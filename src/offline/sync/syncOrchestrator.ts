/**
 * App 啟動／連線恢復時的同步協調層：先把每個模組本機待送出的離線草稿推上去（沒有草稿時
 * 內部 listPending() 回傳空陣列，等於零額外 API 呼叫），再打一次跨模組 checkpoint
 * （/v1/sync/status），只對本機 sync_meta 游標落後、且使用者開啟該模組同步開關的模組，
 * 才呼叫該模組既有的 offline/pullSync.ts::syncFromServer()。單一模組失敗不擋其他模組。
 *
 * 這是全站唯一自動觸發背景同步的地方：各模組 useXSync.ts composable 不再各自於
 * onMounted／shouldUseOnlinePath 變動時重複觸發，避免每次進頁面都打一次 API。
 *
 * 各模組的 push/pull 函式不在這裡 import——offline 層對 feature 只允許 type-only 反向依賴
 * （見 db.ts 開頭註解）。各 feature 改為在自己的 offline/registerSync.ts 呼叫下面的
 * registerModuleSync() 自行註冊，這裡只保有 registry 與比對邏輯。
 */
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import { SystemModuleCode } from '@/core/types'
import { offlineDb } from '@/offline/storage/db'
import { hasCompletedRepair } from '@/offline/sync/pullSyncCursor'
import { syncStatusAPI, type SyncStatusItem } from '@/offline/sync/syncStatusApi'
import { isPwaStandaloneNow } from '@/core/device/useIsPwaStandalone'
import { isServerUnreachable } from '@/core/http/errors'

/** 各模組批次 push 的統一結果契約：networkDown＝曾連不上伺服器而中止；undelivered＝本輪結束仍未
 *  送達（skip／blocked／conflict／單筆錯誤維持 pending）的草稿筆數，orchestrator 據此避免誤報同步完成。 */
export interface PushBatchResult {
  networkDown: boolean
  undelivered: number
}

export interface ModuleSyncSub {
  /** 本機 sync_meta 游標鍵 */
  metaKey: string
  /** 對應後端 SyncStatusSubItem.key（"account"／"category"／"budget"／"goal"／"transaction"）；
   *  沒有子資源拆分的模組（Finance 以外全部）不用帶，退回用模組層級的 latest_updated_at 判斷。 */
  subResourceKey?: string
  syncFromServer: () => Promise<void>
  /** 這個子資源目前非 synced 狀態的本機列（pending_create/update/delete、conflict、blocked）；
   *  供舊裝置補漏判斷「有未送出草稿時先不強制整輪重拉」用。 */
  listPending: () => Promise<unknown[]>
  /** 忽略目前游標，強制整輪重拉一次；由 createPagedPullSync/createCatalogOfflineStack 提供，
   *  成功時會一併保存新游標與這個修復版本的完成標記。 */
  runFullResync: () => Promise<void>
}

export interface ModuleSyncEntry {
  /** 大多模組只有一個子項目；Finance 底下有 5 張獨立資料表，各自一組 metaKey + syncFromServer，
   *  各自依自己的 subResourceKey 對應的檢查點獨立判斷要不要拉，不會因為其中一張表異動
   *  （通常是交易，異動最頻繁）就連帶把其餘幾乎不動的表也重新整批拉一次。 */
  subs: ModuleSyncSub[]
  pushPending: () => Promise<unknown>
  /** 沒有游標的小型參考清單（如食物廠商／分類）：每次同步檢查、所有子項目 pull 完成後整份重抓取代。
   *  失敗只記錄（連不上伺服器除外），不影響已完成的食物同步。 */
  refreshReference?: () => Promise<void>
  /** 不受游標是否落後影響、每次同步檢查都該嘗試的自我修復（目前僅 Finance 分類斷鏈修復使用）：
   *  游標已追上伺服器的裝置永遠不會進到 syncFromServer()，若修復邏輯只藏在裡面就永遠碰不到。 */
  ensureRepaired?: () => Promise<void>
  /** 只有已安裝 PWA（standalone）才需要背景同步；一般瀏覽器分頁維持 API-primary，
   *  不寫入本地 Dexie（跟 useIsPwaStandalone.ts 開頭記載的架構原則一致）。 */
  requiresPwaStandalone?: boolean
}

const moduleSyncRegistry: Partial<Record<SystemModuleCode, ModuleSyncEntry>> = {}

/** 各 feature 在自己的 offline/registerSync.ts 呼叫，由 routes.ts 以 side-effect import
 *  在 App 啟動時（router 建立階段）觸發，保證早於 useAppBootstrapSync.ts 第一次呼叫
 *  checkAndSyncAllModules()。 */
export function registerModuleSync(code: SystemModuleCode, entry: ModuleSyncEntry): void {
  moduleSyncRegistry[code] = entry
}

/** latestUpdatedAt 為 null 代表伺服器端尚無資料；游標不存在或落後於伺服器才需要同步 */
async function needsSyncSub(metaKey: string, latestUpdatedAt: string | null): Promise<boolean> {
  if (latestUpdatedAt === null) return false
  const meta = await offlineDb.syncMeta.get(metaKey)
  const lastSyncedAt = meta?.lastSyncedAt ?? null
  return lastSyncedAt === null || latestUpdatedAt > lastSyncedAt
}

/** 有 subResourceKey 就從 sub_items 找對應子資源的檢查點；沒有（Finance 以外的模組）就直接用
 *  模組層級的 latest_updated_at，跟拆分前行為一致。 */
function resolveLatestUpdatedAt(item: SyncStatusItem, sub: ModuleSyncSub): string | null {
  if (!sub.subResourceKey) return item.latest_updated_at
  const match = item.sub_items?.find((s) => s.key === sub.subResourceKey)
  return match?.latest_updated_at ?? null
}

/** 舊裝置補漏：這個子資源還沒完成過「pull sync 分頁游標」修復版本的一次性全量重拉時，判斷
 *  必須早於下面的 needsSyncSub 時間比較——不能因為本機游標剛好等於伺服器最新時間就跳過補漏，
 *  修復判斷完全獨立於一般游標比對。有未送出的本機草稿時，這輪先不強制整輪重拉（保守延後，下次
 *  背景同步再檢查一次），但仍照舊往下走一般的 needsSyncSub 路徑，不影響既有增量同步。
 *  回傳 true 代表這輪已經整輪重拉完成，呼叫端不用再額外跑一次 needsSyncSub。 */
async function needsFullResync(sub: ModuleSyncSub): Promise<boolean> {
  if (await hasCompletedRepair(sub.metaKey)) return false
  const pending = await sub.listPending()
  if (pending.length > 0) return false
  await sub.runFullResync()
  return true
}

/** dev 模式下每個模組只警告一次，避免漏掛 offline/registerSync.ts 卻完全無聲；
 *  不影響 production 行為，未註冊的模組維持原本「靜默略過」語意（伺服器回傳但前端還沒
 *  支援的新模組本來就該安靜跳過，不是錯誤）。 */
const warnedMissingModules = new Set<SystemModuleCode>()

function warnIfMissingRegistration(module: SystemModuleCode): void {
  if (!import.meta.env.DEV || warnedMissingModules.has(module)) return
  warnedMissingModules.add(module)
  console.warn(
    `[syncOrchestrator] 模組 ${module} 沒有呼叫 registerModuleSync()，同步會被靜默略過，` +
      `檢查對應 feature 的 offline/registerSync.ts 是否有被 routes.ts import。`,
  )
}

/** 單一子項目的 pull。非連線類失敗只記錄、不往外拋，避免排在前面的子項目（例如 Finance 的 Goal）
 *  卡住後讓排在後面的子項目（Transaction）整輪都拉不到；伺服器連不上則往外拋，後面的必然也會失敗。
 *  回傳 true 代表這個子項目 pull 失敗（已記錄），呼叫端要把模組列入失敗，不能回報同步完成。 */
async function pullSubIfNeeded(item: SyncStatusItem, sub: ModuleSyncSub): Promise<boolean> {
  try {
    if (await needsFullResync(sub)) return false
    const latestUpdatedAt = resolveLatestUpdatedAt(item, sub)
    if (await needsSyncSub(sub.metaKey, latestUpdatedAt)) {
      await sub.syncFromServer()
    }
    return false
  } catch (error) {
    if (isServerUnreachable(error)) throw error
    console.warn(`[syncOrchestrator] 子項目 ${sub.metaKey} 同步失敗，繼續處理其餘子項目`, error)
    return true
  }
}

async function refreshReferenceIfAny(entry: ModuleSyncEntry): Promise<void> {
  if (!entry.refreshReference) return
  try {
    await entry.refreshReference()
  } catch (error) {
    if (isServerUnreachable(error)) throw error
    console.warn('[syncOrchestrator] 參考清單更新失敗，保留既有本地資料', error)
  }
}

/** 整輪同步的結果。status：ok＝checkpoint 打得通且流程跑完；skipped＝未登入／非 PWA／checkpoint
 *  業務失敗而沒有實際同步；unreachable＝伺服器連不上（checkpoint、push 或 pull 任一階段），
 *  不得當成全部成功。undelivered＝各模組 push 回報未送達的筆數總和；failedModules＝有未送達
 *  草稿或同步過程拋出非連線類錯誤的模組。 */
export interface CheckAndSyncResult {
  status: 'ok' | 'skipped' | 'unreachable'
  undelivered: number
  failedModules: SystemModuleCode[]
}

interface ModuleSyncOutcome {
  /** 這個模組是否真的跑過 push/pull 流程（被關閉、無權限、未註冊、非 PWA 而跳過者為 false） */
  executed: boolean
  undelivered: number
  failed: boolean
  unreachable: boolean
}

const SKIPPED_OUTCOME: ModuleSyncOutcome = {
  executed: false,
  undelivered: 0,
  failed: false,
  unreachable: false,
}

async function syncModuleIfNeeded(item: SyncStatusItem): Promise<ModuleSyncOutcome> {
  const entry = moduleSyncRegistry[item.module]
  if (!entry) {
    warnIfMissingRegistration(item.module)
    return SKIPPED_OUTCOME
  }
  if (entry.requiresPwaStandalone && !isPwaStandaloneNow()) return SKIPPED_OUTCOME

  const syncSettingsStore = useSyncSettingsStore()
  if (!syncSettingsStore.isSyncEnabled(item.module)) return SKIPPED_OUTCOME
  // 執行層權限閘門：同步偏好會持久化，撤權後仍可能是開啟；沒有這個模組的權限時資料只留本機，
  // 不推送也不拉取（不能只靠 UI 隱藏入口）
  if (!useAuthStore().hasModule(item.module)) return SKIPPED_OUTCOME

  try {
    // 自我修復不看游標是否落後，每次都嘗試一次；游標已追上伺服器的裝置永遠不會走到下面的
    // syncFromServer()，修復必須在這裡獨立跑一次才碰得到。
    await entry.ensureRepaired?.()
    // 伺服器永遠權威：本機異動先推上去，才比對 checkpoint、有更新才拉，避免拉下來的舊資料
    // 蓋掉剛推上去、鏡像裡還沒反映的內容。
    const pushResult = await entry.pushPending()
    // 推送回報連不上伺服器：標記不可用（讓既有的 recovery timer 啟動），並跳過注定失敗的 pull
    if (
      typeof pushResult === 'object' &&
      pushResult !== null &&
      (pushResult as { networkDown?: boolean }).networkDown === true
    ) {
      useServerAvailabilityStore().markServerUnavailable()
      return { executed: true, undelivered: 0, failed: false, unreachable: true }
    }
    const undelivered = (pushResult as { undelivered?: number } | undefined)?.undelivered ?? 0
    if (undelivered > 0) {
      // 背景同步不打擾使用者；未送達的草稿保留在本機待同步／blocked 狀態，下次手動同步或重試時再提示
      console.warn(`[syncOrchestrator] ${item.module} 有 ${undelivered} 筆異動未能送達伺服器`)
    }
    let pullFailed = false
    for (const sub of entry.subs) {
      if (await pullSubIfNeeded(item, sub)) pullFailed = true
    }
    await refreshReferenceIfAny(entry)
    return {
      executed: true,
      undelivered,
      failed: undelivered > 0 || pullFailed,
      unreachable: false,
    }
  } catch (error) {
    // pull 階段伺服器連不上：降級 availability，讓 recovery timer 啟動（殘留路徑）
    const unreachable = isServerUnreachable(error)
    if (unreachable) useServerAvailabilityStore().markServerUnavailable()
    console.warn(`[syncOrchestrator] 模組 ${item.module} 同步失敗`, error)
    return { executed: true, undelivered: 0, failed: !unreachable, unreachable }
  }
}

/** 目前註冊的模組全部都是 requiresPwaStandalone: true；非 PWA 裝置打這支 checkpoint
 *  API 不會有任何模組真的動作，純粹是白打一次網路請求。若未來加入不需要 PWA 的模組，這裡會自動放行。 */
function hasPwaIndependentModule(): boolean {
  return Object.values(moduleSyncRegistry).some((entry) => !entry?.requiresPwaStandalone)
}

/** 防重入鎖：`useAppBootstrapSync.ts` 有 4 條互不協調的觸發路徑（掛載、連線恢復、登入狀態
 *  切換、背景重試計時器），另有 onboarding 流程獨立呼叫，短時間內可能並發呼叫本函式。
 *  併發執行本身不會造成資料重複建立（各模組 push 有 client_uuid 冪等保護），但會讓每個模組
 *  的 pull cursor（sync_meta）在並發的 syncFromServer() 之間交錯讀寫，有漏拉/重複拉一段
 *  增量的風險。比照 request.ts::forcingReLoginPromise 的單例 promise
 *  模式：同一時間只跑一次，其餘呼叫共用同一個 promise；用 finally（而非只在失敗時）重置，
 *  確保下一次呼叫一定能拿到全新的檢查結果，不會因為上一次失敗就卡住不重試。 */
let inFlightCheck: Promise<CheckAndSyncResult> | null = null

export interface CheckAndSyncOptions {
  /** 已有一輪同步進行中時，不共用它的結果，改為等它結束後另外完整再跑一輪（最多排隊一輪，
   *  多個呼叫共用該排隊輪）。用於使用者剛開啟某模組同步開關：進行中的那一輪可能已跳過該模組。 */
  rerunIfBusy?: boolean
}

/** 排隊中的下一輪（見 CheckAndSyncOptions.rerunIfBusy）；開跑時清空 */
let queuedRerun: Promise<CheckAndSyncResult> | null = null

function startCheck(): Promise<CheckAndSyncResult> {
  inFlightCheck = runCheckAndSyncAllModules().finally(() => {
    inFlightCheck = null
  })
  return inFlightCheck
}

/** 未登入時略過（避免對 checkpoint 端點打出必然失敗的 401）；非 PWA 裝置且沒有不需要 PWA 的模組時
 *  也略過（見 hasPwaIndependentModule 的說明） */
export function checkAndSyncAllModules(
  options: CheckAndSyncOptions = {},
): Promise<CheckAndSyncResult> {
  const current = inFlightCheck
  if (!current) return startCheck()
  if (!options.rerunIfBusy) return current
  if (queuedRerun) return queuedRerun
  queuedRerun = current
    .catch(() => undefined)
    .then(() => {
      queuedRerun = null
      // 等待期間若已有別的呼叫開跑新的一輪，它是在開關變更之後才開始，直接共用即可
      return inFlightCheck ?? startCheck()
    })
  return queuedRerun
}

/** 非 PWA 分頁沒有模組要同步，但推薦等線上功能仍可能把全域 availability 標成不可用；恢復計時器與
 *  online 事件都只會走到這裡，所以不可用時用輕量 checkpoint API 探測：打得通就標回可用，連不上則維持
 *  不可用（計時器會再試）。可用時不打任何請求，也不跑模組同步。 */
async function probeNonPwaAvailability(): Promise<CheckAndSyncResult> {
  const availabilityStore = useServerAvailabilityStore()
  if (availabilityStore.isServerAvailable) return skippedResult()
  try {
    await syncStatusAPI.getStatus()
  } catch (error) {
    if (!isServerUnreachable(error)) throw error
    return { status: 'unreachable', undelivered: 0, failedModules: [] }
  }
  availabilityStore.markServerAvailable()
  return skippedResult()
}

async function runCheckAndSyncAllModules(): Promise<CheckAndSyncResult> {
  const authStore = useAuthStore()
  if (!authStore.isLoggedIn) return skippedResult()
  if (!isPwaStandaloneNow() && !hasPwaIndependentModule()) return probeNonPwaAvailability()

  let res: Awaited<ReturnType<typeof syncStatusAPI.getStatus>>
  try {
    res = await syncStatusAPI.getStatus()
  } catch (error) {
    // 啟動時伺服器暫時連不上：標記不可用，讓 useAppBootstrapSync 的 recovery timer 開始重試
    if (!isServerUnreachable(error)) throw error
    useServerAvailabilityStore().markServerUnavailable()
    return { status: 'unreachable', undelivered: 0, failedModules: [] }
  }
  // 打得到這支 checkpoint API 就代表伺服器連得上（見 stores/serverAvailability.ts）；不管業務結果
  // res.result 是什麼，HTTP 往返本身沒有拋出例外就足以證明連線恢復，讓其餘模組跟著切回線上路徑。
  useServerAvailabilityStore().markServerAvailable()
  if (!res.result || !res.data) return skippedResult()

  const result: CheckAndSyncResult = { status: 'ok', undelivered: 0, failedModules: [] }
  let executedModules = 0
  for (const item of res.data.modules) {
    const outcome = await syncModuleIfNeeded(item)
    if (outcome.executed) executedModules += 1
    result.undelivered += outcome.undelivered
    if (outcome.failed) result.failedModules.push(item.module)
    // 任一階段伺服器連不上都如實回報，不誤報成功；其餘模組照常處理（維持既有行為）
    if (outcome.unreachable) result.status = 'unreachable'
  }
  // 沒有任何模組實際執行（同步全關、無權限、未註冊、非 PWA）不能回報成功，否則 UI 會顯示「同步完成」
  if (executedModules === 0) return skippedResult()
  return result
}

function skippedResult(): CheckAndSyncResult {
  return { status: 'skipped', undelivered: 0, failedModules: [] }
}
