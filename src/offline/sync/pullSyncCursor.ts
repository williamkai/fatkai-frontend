/**
 * Pull sync 的分頁游標共用邏輯（M-FS-01 修復，見 docs/code-review/current.md「M-FS-01 修復提案與
 * 交接計畫」方案 A）：body-metric/diet-log/workout-log、food/exercise catalog、finance 五個子資源
 * 共 10 個 Pull sync 子資源，原本各自逐行相同地「每頁成功就立刻保存完成游標」，中斷重試會用推進過的
 * 游標向後端查，永久跳過同一批次裡還沒下載到的同 updated_at 資料。這裡把「整輪成功才保存游標」＋
 * 「manual sync 與背景 orchestrator 共用同一把執行互斥鎖」＋「舊裝置一次性補漏」收斂成一份實作，
 * 10 個子資源的 `syncFromServer` 只需提供自己的 `fetchPage`／`applyItem`。
 */
import { AppError } from '@/core/http/errors'
import type { ApiResponse, PaginatedData } from '@/core/types'
import { offlineDb } from '@/offline/storage/db'

/** 本輪同步不完整（分頁請求失敗，或任一筆項目因本機有未上傳草稿／依賴尚未同步而被跳過）；
 *  status 刻意不用 0 或 502/503/504，避免被 isServerUnreachable() 誤判成斷線而略過真正的錯誤訊息。 */
export class SyncIncompleteError extends AppError {
  constructor(metaKey: string) {
    super({
      message: '本輪同步尚未完成，將於下次自動重試',
      code: 'SYNC_INCOMPLETE',
      status: -1,
      handled: false,
    })
    this.name = 'SyncIncompleteError'
    this.metaKey = metaKey
  }

  metaKey: string
}

/** 同一個 key 共用同一個 in-flight promise，`finally` 重置；比照
 *  `createCatalogOfflineStack.ts::inFlightPushes`／`syncOrchestrator.ts::inFlightCheck` 已驗證的
 *  模式。manual sync（各 `useXxxSync.ts`）與背景 orchestrator 呼叫的是同一個匯出的
 *  `syncFromServer`，包在這裡面就天然共用同一把鎖，呼叫端不用改。只能防同一個 JS 執行環境內的
 *  重入，防不了多分頁／多視窗——這是本輪已知且接受的限制。
 *
 *  額外記錄 `forceFull`：若目前這輪不是 forceFull，但新呼叫要求 forceFull（A4 補漏），不能讓
 *  forceFull 請求直接搭一般那輪的便車——那樣 `since` 不會是 `undefined`，補漏完成標記永遠不會
 *  寫入。改為：先等目前這輪結束（不論成敗），再真的補跑一輪 forceFull；期間新進來的呼叫都指向
 *  這個「即將 forceFull」的 entry，不會插隊變成又一輪一般同步。 */
interface InFlightEntry {
  promise: Promise<unknown>
  forceFull: boolean
}

const inFlight = new Map<string, InFlightEntry>()

export function runExclusive<T>(key: string, forceFull: boolean, fn: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key)
  if (existing && (!forceFull || existing.forceFull)) {
    return existing.promise as Promise<T>
  }

  const start = (): Promise<T> => {
    const operation = fn().finally(() => {
      if (inFlight.get(key)?.promise === operation) inFlight.delete(key)
    })
    inFlight.set(key, { promise: operation, forceFull })
    return operation
  }

  if (!existing) return start()

  // existing 存在但不是 forceFull，而這次呼叫要求 forceFull：等目前這輪先落地（無論成敗），
  // 再補跑一輪真正的 forceFull。
  const upgraded = existing.promise.catch(() => undefined).then(start)
  inFlight.set(key, { promise: upgraded, forceFull: true })
  return upgraded
}

/** 第一頁回看秒數（M-017）：後端 `updated_at` 是交易「開始」時間，較早開始、較晚提交的寫入會帶
 *  比游標更舊的時間，嚴格 `updated_at > since` 永遠拉不到。每輪第一頁固定多回看這段時間，
 *  本地寫入一律以 id 冪等 upsert（含 tombstone），重複收到同一筆不會產生重複列。 */
export const PULL_SYNC_LOOKBACK_MS = 60_000

/** 游標減去回看時間；無法解析的游標原樣回傳，交給後端判斷。 */
function applyLookback(cursor: string | undefined): string | undefined {
  if (cursor === undefined) return undefined
  const ms = Date.parse(cursor)
  if (Number.isNaN(ms)) return cursor
  return new Date(ms - PULL_SYNC_LOOKBACK_MS).toISOString()
}

/** 取兩個游標較新者，避免回看讓游標倒退；以時間值比較，不依賴字串格式。 */
function maxCursor(stored: string | undefined, latest: string | null): string | null {
  if (stored === undefined) return latest
  if (latest === null) return null
  return Date.parse(latest) > Date.parse(stored) ? latest : stored
}

function repairMarkerKey(metaKey: string): string {
  return `${metaKey}::pullSyncRepairV1`
}

async function readCursor(metaKey: string): Promise<string | undefined> {
  const meta = await offlineDb.syncMeta.get(metaKey)
  return meta?.lastSyncedAt ?? undefined
}

async function writeCursor(metaKey: string, lastSyncedAt: string): Promise<void> {
  await offlineDb.syncMeta.put({ module: metaKey, lastSyncedAt })
}

/** 舊裝置是否已完成過一次「這個修復版本」的補漏；見 createPagedPullSync 的補充說明。 */
export async function hasCompletedRepair(metaKey: string): Promise<boolean> {
  const marker = await offlineDb.syncMeta.get(repairMarkerKey(metaKey))
  return marker !== undefined
}

async function markRepairCompleted(metaKey: string): Promise<void> {
  await offlineDb.syncMeta.put({
    module: repairMarkerKey(metaKey),
    lastSyncedAt: new Date().toISOString(),
  })
}

/** `skipped-local-pending`：本機有等待自動送出的草稿（pending_*），這輪跳過、下輪重試，擋住游標；
 *  `skipped-local-conflict`：本機列被伺服器拒絕（conflict／blocked），需要使用者介入，不是暫時狀態，
 *  不擋游標，避免一筆衝突讓整輪同步永遠重拉（S7）；`skipped-unresolved`：依賴的其他資源尚未同步。 */
export type ApplyItemOutcome =
  | 'applied'
  | 'skipped-local-pending'
  | 'skipped-local-conflict'
  | 'skipped-unresolved'

export interface PagedPullSyncConfig<TItem extends { id: number; updated_at: string }> {
  /** `offlineDb.syncMeta` 的游標鍵，同時也是互斥鎖與修復標記的鍵 */
  metaKey: string
  perPage?: number
  /** 第一頁：`since` = 已存游標減 60 秒（M-017；或 undefined），不帶 `after_id`，走 offset 分頁；
   *  第二頁起：`since` / `after_id` = 上一頁最後一筆的 `updated_at` / `id`，`page` 固定 1（keyset，R-034）。 */
  fetchPage: (params: {
    since?: string
    after_id?: number
    page: number
    per_page: number
  }) => Promise<ApiResponse<PaginatedData<TItem>>>
  /** 套用單筆項目；回傳 'skipped-local-pending'／'skipped-unresolved' 代表本輪不完整（本機有等待
   *  送出的草稿、或依賴的其他資源尚未同步到本機），不會因此中斷分頁，但整輪結束後不會保存游標，
   *  下次會整輪重試。'skipped-local-conflict'（待使用者處理的衝突）視為這一筆已處理，不擋游標。 */
  applyItem: (item: TItem) => Promise<ApplyItemOutcome>
  /** 每頁套用完呼叫一次（loaded：本輪已處理筆數；total：第一頁回報的總筆數）。首次全量同步量大
   *  （食物庫約 2,400 筆）時供 UI 顯示進度；整輪結束後由呼叫端自行清除進度。 */
  onProgress?: (progress: { loaded: number; total: number }) => void
}

export interface PagedPullSync {
  /** `forceFull: true` 忽略目前已存的游標，本輪固定 `since = undefined`，用於 A4 舊裝置補漏；
   *  一般呼叫（manual sync／orchestrator 判斷游標落後）省略即可。 */
  syncFromServer: (options?: { forceFull?: boolean }) => Promise<void>
}

/** 建立一個 Pull sync 子資源的分頁游標邏輯；行為見檔案開頭說明與
 *  docs/code-review/current.md「M-FS-01 修復提案與交接計畫」A2／A4／A5。 */
export function createPagedPullSync<TItem extends { id: number; updated_at: string }>(
  config: PagedPullSyncConfig<TItem>,
): PagedPullSync {
  const perPage = config.perPage ?? 100

  async function runRound(forceFull: boolean): Promise<void> {
    const since = forceFull ? undefined : await readCursor(config.metaKey)
    // 第一頁沿用已存游標；第二頁起改用 (updated_at, id) keyset，避免翻頁途中已讀資料被更新導致
    // offset 位移、後面的資料被永久跳過（後端 known-design §60）。
    let requestSince = applyLookback(since)
    let afterId: number | undefined
    let latest: string | null = null
    let incomplete = false
    let loaded = 0
    let total = 0

    for (;;) {
      const res = await config.fetchPage({
        since: requestSince,
        ...(afterId !== undefined ? { after_id: afterId } : {}),
        page: 1,
        per_page: perPage,
      })
      if (!res.result || !res.data) {
        incomplete = true
        break
      }

      const items = res.data.items
      if (total === 0) total = res.data.total
      for (const item of items) {
        const outcome = await config.applyItem(item)
        if (outcome === 'skipped-local-pending' || outcome === 'skipped-unresolved') {
          incomplete = true
          continue
        }
        if (latest === null || item.updated_at > latest) {
          latest = item.updated_at
        }
      }

      loaded += items.length
      config.onProgress?.({ loaded, total })

      if (items.length < perPage) break
      const last = items[items.length - 1]!
      requestSince = last.updated_at
      afterId = last.id
    }

    if (incomplete) {
      throw new SyncIncompleteError(config.metaKey)
    }
    // 回看後本輪見過的最大 updated_at 可能小於已存游標，取 max 避免游標倒退
    const nextCursor = maxCursor(since, latest)
    if (nextCursor !== null && nextCursor !== since) {
      await writeCursor(config.metaKey, nextCursor)
    }
    // 這一輪等同一次完整重拉（不論是 forceFull 觸發還是本來游標就不存在），標記這個修復版本
    // 已完成，下次背景同步不用再對這個子資源重跑一次全量補漏。
    if (since === undefined) {
      await markRepairCompleted(config.metaKey)
    }
  }

  return {
    syncFromServer: (options) => {
      const forceFull = options?.forceFull ?? false
      return runExclusive(config.metaKey, forceFull, () => runRound(forceFull))
    },
  }
}
