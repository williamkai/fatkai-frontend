/**
 * food-library／exercise-library 這兩份「目錄快取＋push queue＋pull sync＋sync composable」
 * 逐行相同（只有欄位映射、API 物件、SystemModuleCode、錯誤文字不同）的深模組。跟
 * `createMirrorTableHelpers.ts` 開頭註解說明的「不強行泛化 markSynced／createDraft」不衝突——
 * 那份註解指的是 body-metric/diet-log/workout-log/finance 各自內嵌了 BMR／營養素快照／sets
 * 整包替換這類真正的業務計算；食物庫／動作庫目錄純粹是「挑既有項目或手打自訂項目」，
 * 建立預設值與 push 成功回寫欄位在兩邊完全一致，才值得收進同一個深模組。
 *
 * 呼叫端維持在各 feature 的 `offline/mirrorRepository.ts`／`offline/pushQueue.ts`／
 * `offline/pullSync.ts`／`composables/useXCatalogSync.ts`，這幾個檔案只重新匯出這裡組裝好的
 * stack 成員，原本的匯入路徑與函式名稱都不用改。
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import type { Table } from 'dexie'

import { AppError, isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { ApiResponse, PaginatedData, SystemModuleCode } from '@/core/types'
import { nextRevision } from '@/offline/mirror/mirrorRevision'
import { createMirrorTableHelpers } from '@/offline/mirror/createMirrorTableHelpers'
import { createPagedPullSync, type ApplyItemOutcome } from '@/offline/sync/pullSyncCursor'
import type { PushBatchResult } from '@/offline/sync/syncOrchestrator'
import { findByLocalId } from '@/offline/storage/localId'
import { resolveServerIdByClientUuid } from '@/offline/sync/resolveServerIdByClientUuid'
import { useIsPwaStandalone } from '@/core/device/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'

export interface CatalogMirrorRecord<S extends string> {
  clientUuid: string
  serverId: number | null
  isPublic: boolean
  creatorId: number | null
  parentId: number | null
  imageUrl: string | null
  syncStatus: S
  updatedAt: string
  /** 本機版本，見 offline/mirror/mirrorRevision.ts */
  localRevision?: number
}

export type CatalogPushOutcome = 'ok' | 'skip' | 'network-down'

/** createOnlineFirst 的結果：synced = 伺服器已建立並寫進本機鏡像；draft = 連不上伺服器，已改存
 *  本機草稿（沿用同一個 clientUuid，之後 push 由後端冪等處理，不會重複建立）；rejected = 伺服器
 *  拒絕（驗證失敗、權限不足等），本機什麼都沒寫。 */
export type CatalogOnlineFirstResult<TRecord> =
  | { status: 'synced'; record: TRecord }
  | { status: 'draft'; record: TRecord }
  | { status: 'rejected'; error: unknown }

export interface CatalogSyncStatuses<S extends string> {
  pendingCreate: S
  synced: S
  conflict: S
  blocked: S
}

export interface CatalogOfflineConfig<
  TRecord extends CatalogMirrorRecord<S>,
  TSyncItem extends {
    id: number
    client_uuid: string
    deleted_at: string | null
    updated_at: string
  },
  TCreateData,
  TUpdateData,
  TCreateResponse extends {
    id: number
    is_public: boolean
    parent_id: number | null
    updated_at: string
    /** 伺服器端這個資源目前登記的冪等鍵；重用既有 Fork 時可能與送出的鍵不同（後端 M-001 修好後會相同） */
    client_uuid?: string
  },
  S extends string,
> {
  /** Dexie table，如 offlineDb.foodCatalogMirror */
  table: Table<TRecord, string>
  /** 對應 syncSettingsStore.isSyncEnabled() 用的模組代碼 */
  module: SystemModuleCode
  /** Pull sync 游標 key，寫入 offlineDb.syncMeta */
  syncModuleKey: string
  statuses: CatalogSyncStatuses<S>
  api: {
    create: (data: TCreateData) => Promise<ApiResponse<TCreateResponse>>
    /** 推送期間又被編輯的草稿（已有伺服器 id、仍待送出）補送最新內容用；後端 PATCH 為原地更新 */
    update: (id: number, data: TUpdateData) => Promise<ApiResponse<TCreateResponse>>
    /** 依 updated_at 游標分頁取得異動（所有 Public + 自己的 Private，含已刪除） */
    sync: (params: {
      since?: string
      after_id?: number
      page?: number
      per_page?: number
    }) => Promise<ApiResponse<PaginatedData<TSyncItem>>>
  }
  /** 本機草稿 → API create payload */
  toApiCreateData: (draft: TRecord) => TCreateData
  /** 本機草稿 → API update payload（補送推送期間的編輯；不含 client_uuid） */
  toApiUpdateData: (draft: TRecord) => TUpdateData
  /** Pull sync 回應項目 → 本機鏡像列欄位（不含 syncStatus，一律由這裡統一補上 synced） */
  toMirrorRecord: (item: TSyncItem) => Omit<TRecord, 'syncStatus'>
  /** 離線關鍵字搜尋要比對哪些欄位；keyword 已經過 trim + toLowerCase */
  matchesSearch: (record: TRecord, normalizedKeyword: string) => boolean
  /** Pull sync 每頁筆數；預設 100。首次全量同步量大的目錄（食物庫）可調到後端上限。 */
  perPage?: number
  /** 同步失敗 toast 文字，如「食物庫同步失敗，請稍後再試」 */
  syncErrorMessage: string
}

export interface UseCatalogSyncReturn<TRecord, TInput> {
  /** 瀏覽器實際連線狀態（單純 navigator.onLine），僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕應以此決定要不要顯示，見 shouldUseOnlinePath 的說明 */
  isPwaStandalone: Ref<boolean>
  /** 使用者是否開啟這個模組的同步開關（純本機偏好） */
  isSyncEnabled: ComputedRef<boolean>
  /** 是否真的可以走線上路徑：僅已安裝 PWA 才需要本機目錄快取，非 PWA 分頁一律視為已同步、不執行
   *  pull（避免把伺服器資料寫進非 PWA 分頁的 Dexie，違反「本地儲存僅限 PWA」原則），
   *  連線正常「且」同步開關開啟才允許 */
  shouldUseOnlinePath: ComputedRef<boolean>
  isSyncing: Ref<boolean>
  /** 離線挑選公開/私人項目用：本地目錄快取的關鍵字搜尋，不打 API */
  searchOffline: (keyword: string) => Promise<TRecord[]>
  listOffline: () => Promise<TRecord[]>
  /** 只需要少數幾筆 serverId 對應資料時使用（例如補圖片），走 serverId 索引查詢，
   *  不必像 listOffline 整表掃描。傳空陣列直接回傳空陣列，不查表。 */
  listOfflineByServerIds: (serverIds: number[]) => Promise<TRecord[]>
  /** 離線手打自訂項目，比照線上建立一律變成公開項目 */
  createOffline: (input: TInput) => Promise<TRecord>
  /** 本機優先模式下、連線正常時的新增：先打 API 建立，成功後直接寫成 synced 列；連不上伺服器才
   *  降級成本機草稿。呼叫端須自行確認連線／同步模式，這裡不看 shouldUseOnlinePath。 */
  createOnlineFirst: (input: TInput) => Promise<CatalogOnlineFirstResult<TRecord>>
  /** Partial 更新本機鏡像單一列的欄位；服務本機草稿的直接編輯，以及線上編輯成功後回頭同步
   *  本機快取，兩者共用同一支函式 */
  updateOffline: (clientUuid: string, fields: Partial<TInput>) => Promise<void>
  syncNow: () => Promise<void>
}

export interface CatalogOfflineStack<TRecord extends { syncStatus: string }, TInput> {
  createOfflineRecord: (input: TInput) => Promise<TRecord>
  createOnlineFirst: (input: TInput) => Promise<CatalogOnlineFirstResult<TRecord>>
  listCatalog: () => Promise<TRecord[]>
  searchCatalog: (keyword: string) => Promise<TRecord[]>
  getByClientUuid: (clientUuid: string) => Promise<TRecord | undefined>
  listPending: () => Promise<TRecord[]>
  setStatus: (clientUuid: string, syncStatus: TRecord['syncStatus']) => Promise<void>
  markSynced: (
    clientUuid: string,
    server: { serverId: number; isPublic: boolean; parentId: number | null; updatedAt: string },
  ) => Promise<void>
  upsertFromServer: (record: TRecord) => Promise<void>
  removeRecord: (clientUuid: string) => Promise<void>
  updateLocalFields: (clientUuid: string, fields: Partial<TInput>) => Promise<void>
  /** 上傳代表圖片成功後，把回傳的 URL patch 回本機鏡像那一列；imageUrl 不屬於 TInput
   *  （只有 pull sync／建立時才會寫入），所以獨立一支，不能沿用 updateLocalFields。 */
  updateImageUrl: (clientUuid: string, imageUrl: string) => Promise<void>
  pushDraft: (draft: TRecord) => Promise<CatalogPushOutcome>
  resolveServerId: (clientUuid: string) => Promise<number | null>
  /** numericId > 0：真正的伺服器 id，直接依 serverId 查列；< 0：`localIdFromClientUuid` 合成 id，
   *  依 clientUuid 的雜湊反查列。供「畫面傳來的數字 id 可能來自本機挑選」的呼叫端解析成目錄列。 */
  resolveByNumericId: (numericId: number) => Promise<TRecord | null>
  /** 線上直送前確保數字 id 是真正的伺服器 id：正數直接沿用；負數反查目錄列，沒有 serverId 就
   *  先推送一次（同 resolveServerId，多一步由數字 id 反查 clientUuid）。 */
  resolveOnlineNumericId: (numericId: number) => Promise<number | null>
  pushAllPending: () => Promise<PushBatchResult>
  syncModuleKey: string
  syncFromServer: () => Promise<void>
  /** 目前這輪 pull 的進度（loaded／total）；沒在同步或只有一頁時為 null，供首次大量同步顯示進度 */
  syncProgress: Ref<{ loaded: number; total: number } | null>
  /** 忽略目前游標，強制從頭全量重拉一次；供舊裝置補漏使用，見 syncOrchestrator.ts。 */
  runFullResync: () => Promise<void>
  useCatalogSync: () => UseCatalogSyncReturn<TRecord, TInput>
}

const PER_PAGE = 100
/** 一次推送內，因回應回來時又被編輯而補送的最多次數；超過就留待下一輪背景同步 */
const MAX_SUPERSEDED_REPUSH = 3

export function createCatalogOfflineStack<
  TRecord extends CatalogMirrorRecord<S>,
  TInput extends object,
  TSyncItem extends {
    id: number
    client_uuid: string
    deleted_at: string | null
    updated_at: string
  },
  TCreateData,
  TUpdateData,
  TCreateResponse extends {
    id: number
    is_public: boolean
    parent_id: number | null
    updated_at: string
    /** 伺服器端這個資源目前登記的冪等鍵；重用既有 Fork 時可能與送出的鍵不同（後端 M-001 修好後會相同） */
    client_uuid?: string
  },
  S extends string,
>(
  config: CatalogOfflineConfig<TRecord, TSyncItem, TCreateData, TUpdateData, TCreateResponse, S>,
): CatalogOfflineStack<TRecord, TInput> {
  const tableHelpers = createMirrorTableHelpers<TRecord, S>(config.table, config.statuses.synced)
  // 同一筆 clientUuid 的併發推送鎖：背景自動同步（syncOrchestrator.ts）與使用者操作觸發的
  // resolveServerId（例如把離線建立的項目立刻拿去記錄）可能對同一筆尚未推送的草稿同時呼叫
  // pushDraft，即使後端有 client_uuid 冪等保護、重複呼叫不會產生重複資料，仍會白白多打一次
  // API（finance transaction 情境下還會多鎖一次帳戶）。比照 request.ts::forcingReLoginPromise
  // 的單例 promise 模式，鍵改成每筆 clientUuid 各自一個。
  const inFlightPushes = new Map<string, Promise<CatalogPushOutcome>>()

  const buildDraft = (input: TInput): TRecord =>
    ({
      clientUuid: crypto.randomUUID(),
      serverId: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: config.statuses.pendingCreate,
      updatedAt: new Date().toISOString(),
      localRevision: 1,
      ...input,
    }) as unknown as TRecord

  const createOfflineRecord = async (input: TInput): Promise<TRecord> => {
    const record = buildDraft(input)
    await config.table.put(record)
    return record
  }

  /** 先產生 clientUuid 再打 API（payload 帶 client_uuid），逾時但伺服器其實已建立時，降級的
   *  草稿之後 push 會被後端冪等認出是同一筆。成功時的欄位回寫比照 markSynced。 */
  const createOnlineFirst = async (input: TInput): Promise<CatalogOnlineFirstResult<TRecord>> => {
    const draft = buildDraft(input)
    let res: ApiResponse<TCreateResponse>
    try {
      res = await config.api.create(config.toApiCreateData(draft))
    } catch (error) {
      if (!isServerUnreachable(error)) return { status: 'rejected', error }
      await config.table.put(draft)
      return { status: 'draft', record: draft }
    }
    if (!res.result || !res.data) {
      return {
        status: 'rejected',
        error: new AppError({
          message: res.message || '新增失敗',
          code: res.code || 'UNKNOWN',
          status: 200,
          handled: false,
        }),
      }
    }
    const record = {
      ...draft,
      // 以伺服器登記的鍵為本機主鍵：伺服器重用了既有 Fork 並回傳另一個鍵時，下一次 pull 才不會多出同一 serverId 的第二列
      clientUuid: res.data.client_uuid ?? draft.clientUuid,
      serverId: res.data.id,
      isPublic: res.data.is_public,
      parentId: res.data.parent_id,
      updatedAt: res.data.updated_at,
      syncStatus: config.statuses.synced,
    }
    await config.table.put(record)
    return { status: 'synced', record }
  }

  const listCatalog = async (): Promise<TRecord[]> => config.table.toArray()

  const listByServerIds = async (serverIds: number[]): Promise<TRecord[]> => {
    if (serverIds.length === 0) return []
    return config.table.where('serverId').anyOf(serverIds).toArray()
  }

  const searchCatalog = async (keyword: string): Promise<TRecord[]> => {
    const normalized = keyword.trim().toLowerCase()
    if (!normalized) return listCatalog()
    return config.table.filter((record) => config.matchesSearch(record, normalized)).toArray()
  }

  const getByClientUuid = async (clientUuid: string): Promise<TRecord | undefined> =>
    config.table.get(clientUuid)

  const markSynced = async (
    clientUuid: string,
    server: { serverId: number; isPublic: boolean; parentId: number | null; updatedAt: string },
  ): Promise<void> => {
    await config.table.update(clientUuid, {
      ...server,
      syncStatus: config.statuses.synced,
    } as never)
  }

  const updateLocalFields = async (clientUuid: string, fields: Partial<TInput>): Promise<void> => {
    await config.table.db.transaction('rw', config.table, async () => {
      const existing = await config.table.get(clientUuid)
      if (!existing) return
      // 使用者意圖造成的本機寫入：版本 +1，讓進行中的線上回應知道這一列又被改過。
      // conflict 的草稿（例如引用的廠商被停用、或撞名）使用者改內容就是在處理衝突，重新排入推送；
      // blocked（沒權限）改內容也不會變可行，維持原狀。
      await config.table.update(clientUuid, {
        ...fields,
        ...(existing.syncStatus === config.statuses.conflict
          ? { syncStatus: config.statuses.pendingCreate }
          : {}),
        updatedAt: new Date().toISOString(),
        localRevision: nextRevision(existing),
      } as never)
    })
  }

  const updateImageUrl = async (clientUuid: string, imageUrl: string): Promise<void> => {
    await config.table.update(clientUuid, {
      imageUrl,
      updatedAt: new Date().toISOString(),
    } as never)
  }

  /** 推送一次：沒有伺服器 id 就 create；已有（推送期間又被編輯、補送最新內容）就 update。
   *  成功後以送出當下的草稿快照做 compare-and-set：回應回來時若這一列又被改過，
   *  只記下伺服器 id、維持待送出，回傳 'superseded' 讓呼叫端補送，不能標成 synced 讓下一輪 pull 用伺服器舊內容覆蓋。 */
  const pushOnce = async (draft: TRecord): Promise<CatalogPushOutcome | 'superseded'> => {
    const res =
      draft.serverId != null
        ? await config.api.update(draft.serverId, config.toApiUpdateData(draft))
        : await config.api.create(config.toApiCreateData(draft))
    if (!res.result || !res.data) return 'skip'
    const identity = {
      serverId: res.data.id,
      isPublic: res.data.is_public,
      parentId: res.data.parent_id,
    }
    const written = await tableHelpers.markSyncedIfRevisionUnchanged(
      draft,
      { ...identity, updatedAt: res.data.updated_at } as Partial<TRecord>,
      {
        idPatch: identity as Partial<TRecord>,
        supersededStatus: () => config.statuses.pendingCreate,
      },
    )
    if (
      written === 'applied' &&
      res.data.client_uuid &&
      res.data.client_uuid !== draft.clientUuid
    ) {
      await rekeyToServerUuid(draft.clientUuid, res.data.client_uuid)
    }
    return written === 'superseded' ? 'superseded' : 'ok'
  }

  /** 伺服器回傳的鍵與草稿鍵不同（重用既有 Fork）：本機只保留一列，以伺服器的鍵為準；
   *  已有伺服器鍵的列（例如 pull 先到）以它為準並丟掉草稿列，否則把草稿列改成伺服器的鍵。 */
  const rekeyToServerUuid = async (draftUuid: string, serverUuid: string): Promise<void> => {
    await config.table.db.transaction('rw', config.table, async () => {
      const draftRow = await config.table.get(draftUuid)
      if (!draftRow) return
      const serverRow = await config.table.get(serverUuid)
      await config.table.delete(draftUuid)
      if (!serverRow) await config.table.put({ ...draftRow, clientUuid: serverUuid } as TRecord)
    })
  }

  const attemptPushDraft = async (draft: TRecord): Promise<CatalogPushOutcome> => {
    try {
      let current = draft
      for (let attempt = 0; attempt < MAX_SUPERSEDED_REPUSH; attempt += 1) {
        const outcome = await pushOnce(current)
        if (outcome !== 'superseded') return outcome
        const latest = await getByClientUuid(draft.clientUuid)
        if (!latest || latest.syncStatus !== config.statuses.pendingCreate) return 'ok'
        current = latest
      }
      // 使用者一直在改：先放著，下一輪背景同步再補送（本機內容已保留，不會遺失）
      return 'ok'
    } catch (error) {
      if (isServerUnreachable(error)) return 'network-down'
      if (error instanceof AppError && error.status === 403) {
        await tableHelpers.setStatus(draft.clientUuid, config.statuses.blocked)
        return 'skip'
      }
      // 建立即分支上線後，同名同關鍵欄位的手打項目會改成自動 fork，正常情況不會再收到 409；
      // 保留這個分支給真正意外的衝突（例如伺服器端另有其他唯一性規則，或補送更新時撞到同名）。
      // 引用的關聯項目在離線期間被停用或刪除（如食物的廠商／分類，後端回 400 BIZ_RULE_VIOLATION）：
      // 標成衝突留在本機，不要靜默丟棄，也不要讓整批 push 卡在這一筆。
      if (
        error instanceof AppError &&
        error.status === 400 &&
        error.code === 'BIZ_RULE_VIOLATION'
      ) {
        await tableHelpers.setStatus(draft.clientUuid, config.statuses.conflict)
        return 'skip'
      }
      if (error instanceof AppError && error.status === 409) {
        await tableHelpers.setStatus(draft.clientUuid, config.statuses.conflict)
        return 'skip'
      }
      // 400／422 是這筆草稿自身的資料錯誤（如數值超出後端範圍），重試必定失敗：
      // 標成衝突留在本機，不要讓整批共用目錄的 push 卡在這一筆
      if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
        await tableHelpers.setStatus(draft.clientUuid, config.statuses.conflict)
        return 'skip'
      }
      throw error
    }
  }

  const pushDraft = (draft: TRecord): Promise<CatalogPushOutcome> => {
    if (draft.syncStatus !== config.statuses.pendingCreate) return Promise.resolve('skip')

    const existing = inFlightPushes.get(draft.clientUuid)
    if (existing) return existing

    const operation = attemptPushDraft(draft).finally(() => {
      inFlightPushes.delete(draft.clientUuid)
    })
    inFlightPushes.set(draft.clientUuid, operation)
    return operation
  }

  /** 解析 serverId 專用的推送：斷線時拋出「連不上伺服器」，不能回傳 null——
   *  null 代表「真的解析不到」（被拒絕或不存在），呼叫端（飲食／健身紀錄）會中止並提示找不到；
   *  拋出後呼叫端才會以 isServerUnreachable() 判斷、改存本機草稿。handled: true 避免非 PWA 分頁
   *  在全域 handleError 已提示連線失敗後重複跳 toast。背景 pushAllPending 仍用 pushDraft 的
   *  'network-down' 回傳值中止整批，不受影響。 */
  const pushDraftOrThrowIfUnreachable = async (draft: TRecord): Promise<CatalogPushOutcome> => {
    const outcome = await pushDraft(draft)
    if (outcome === 'network-down') {
      throw new AppError({
        message: '無法連線到伺服器',
        code: 'UNKNOWN',
        status: 0,
        handled: true,
      })
    }
    return outcome
  }

  const resolveServerId = async (clientUuid: string): Promise<number | null> => {
    return resolveServerIdByClientUuid(clientUuid, getByClientUuid, pushDraftOrThrowIfUnreachable)
  }

  /** 回傳統一的批次結果；skip（blocked／conflict）計入 undelivered，不擋後面的草稿與 pull。
   *  單筆未預期錯誤同樣隔離，迴圈結束後才 rethrow 第一個（與各模組 push 同一套語意）。 */
  const pushAllPending = async (): Promise<PushBatchResult> => {
    const pending = await tableHelpers.listPending()
    let undelivered = 0
    let firstError: unknown
    for (const draft of pending) {
      try {
        const outcome = await pushDraft(draft)
        if (outcome === 'network-down') return { networkDown: true, undelivered }
        if (outcome === 'skip') undelivered += 1
      } catch (error) {
        firstError ??= error
        undelivered += 1
      }
    }
    if (firstError !== undefined) throw firstError
    return { networkDown: false, undelivered }
  }

  const resolveByNumericId = async (numericId: number): Promise<TRecord | null> => {
    // 正數是真正的伺服器 id，走 serverId 索引，不必整表讀出（公開目錄可能很大）
    if (numericId > 0) {
      return (await config.table.where('serverId').equals(numericId).first()) ?? null
    }
    // 負數是 clientUuid 產生的合成 id，反推主鍵前綴走索引
    return (await findByLocalId(config.table, numericId)) ?? null
  }

  const resolveOnlineNumericId = async (numericId: number): Promise<number | null> => {
    if (numericId > 0) return numericId
    const record = await resolveByNumericId(numericId)
    if (!record) return null
    return resolveServerId(record.clientUuid)
  }

  const applyItem = async (item: TSyncItem): Promise<ApplyItemOutcome> =>
    tableHelpers.applyServerItem(item.client_uuid, item.deleted_at, async () => {
      return { ...config.toMirrorRecord(item), syncStatus: config.statuses.synced } as TRecord
    })

  /** 依游標分頁抓到抓完為止；公開目錄資料量可能不小，同一套邏輯處理首次全量同步與例行增量同步。
   *  整輪成功才保存完成游標、manual sync 與背景 orchestrator 互斥鎖、舊裝置一次性補漏，皆由
   *  createPagedPullSync 統一處理，見 pullSyncCursor.ts 開頭說明。 */
  const perPage = config.perPage ?? PER_PAGE
  const syncProgress = ref<{ loaded: number; total: number } | null>(null)
  const pagedPullSync = createPagedPullSync<TSyncItem>({
    metaKey: config.syncModuleKey,
    perPage,
    onProgress: (progress) => {
      syncProgress.value = progress.loaded < progress.total ? progress : null
    },
    // 包一層箭頭函式，不要直接傳 config.api.sync：避免 module 載入當下就讀取屬性值，見
    // body-metric/offline/pullSync.ts 同一處的說明。
    fetchPage: (params) => config.api.sync(params),
    applyItem,
  })
  const syncFromServer = async (): Promise<void> => {
    try {
      await pagedPullSync.syncFromServer()
    } finally {
      syncProgress.value = null
    }
  }
  const runFullResync = async (): Promise<void> => {
    try {
      await pagedPullSync.syncFromServer({ forceFull: true })
    } finally {
      syncProgress.value = null
    }
  }

  function useCatalogSync(): UseCatalogSyncReturn<TRecord, TInput> {
    const { isOnline } = useOnlineStatus()
    const { isPwaStandalone } = useIsPwaStandalone()
    const isSyncing = ref(false)

    const authStore = useAuthStore()
    const syncSettingsStore = useSyncSettingsStore()
    const serverAvailabilityStore = useServerAvailabilityStore()
    const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(config.module))
    // 僅已安裝 PWA 才需要本機目錄快取，非 PWA 分頁一律視為已同步、不執行 pull（避免把伺服器資料
    // 寫進非 PWA 分頁的 Dexie，違反「本地儲存僅限 PWA」原則）。
    const shouldUseOnlinePath = computed(
      () => isPwaStandalone.value && isOnline.value && isSyncEnabled.value,
    )

    const syncNow = async (): Promise<void> => {
      if (isSyncing.value) return
      if (!shouldUseOnlinePath.value) return
      // 執行層權限閘門：撤權後同步偏好仍可能是開啟，沒有模組權限時本機草稿保留、不送同步 API
      if (!authStore.hasModule(config.module)) return

      isSyncing.value = true
      try {
        // 與 useMirrorSyncPwaGated.syncNow 同一套語意：連不上伺服器就標記不可用並略過注定失敗的 pull
        let networkDown = false
        try {
          networkDown = (await pushAllPending()).networkDown
        } catch (error) {
          if (isServerUnreachable(error)) networkDown = true
          else showComposableApiErrorToast(error, config.syncErrorMessage)
        }
        if (networkDown) {
          serverAvailabilityStore.markServerUnavailable()
        } else {
          try {
            await syncFromServer()
          } catch (error) {
            if (isServerUnreachable(error)) serverAvailabilityStore.markServerUnavailable()
            else showComposableApiErrorToast(error, config.syncErrorMessage)
          }
        }
      } finally {
        isSyncing.value = false
      }
    }

    // 背景自動同步（App 啟動／斷線恢復時的 push + 有更新才 pull）統一由 syncOrchestrator.ts 負責，
    // 不在這裡的 mount／shouldUseOnlinePath 變動時重複觸發；syncNow() 保留給手動「立即同步」按鈕呼叫。

    return {
      isOnline,
      isPwaStandalone,
      isSyncEnabled,
      shouldUseOnlinePath,
      isSyncing,
      searchOffline: searchCatalog,
      listOffline: listCatalog,
      listOfflineByServerIds: listByServerIds,
      createOffline: createOfflineRecord,
      createOnlineFirst,
      updateOffline: updateLocalFields,
      syncNow,
    }
  }

  return {
    createOfflineRecord,
    createOnlineFirst,
    listCatalog,
    searchCatalog,
    getByClientUuid,
    listPending: tableHelpers.listPending,
    setStatus: tableHelpers.setStatus,
    markSynced,
    upsertFromServer: tableHelpers.upsertFromServer,
    removeRecord: tableHelpers.removeRecord,
    updateLocalFields,
    updateImageUrl,
    pushDraft,
    resolveServerId,
    resolveByNumericId,
    resolveOnlineNumericId,
    pushAllPending,
    syncModuleKey: config.syncModuleKey,
    syncFromServer,
    syncProgress,
    runFullResync,
    useCatalogSync,
  }
}
