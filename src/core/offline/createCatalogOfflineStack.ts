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

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { ApiResponse, PaginatedData, SystemModuleCode } from '@/core/types'
import { createMirrorTableHelpers } from './createMirrorTableHelpers'
import { offlineDb } from './db'
import { localIdFromClientUuid } from './localId'
import { resolveServerIdByClientUuid } from './resolveServerIdByClientUuid'
import { useIsPwaStandalone } from './useIsPwaStandalone'
import { useOnlineStatus } from './useOnlineStatus'

export interface CatalogMirrorRecord<S extends string> {
  clientUuid: string
  serverId: number | null
  isPublic: boolean
  creatorId: number | null
  parentId: number | null
  imageUrl: string | null
  syncStatus: S
  updatedAt: string
}

export type CatalogPushOutcome = 'ok' | 'skip' | 'network-down'

export interface CatalogSyncStatuses<S extends string> {
  pendingCreate: S
  synced: S
  conflict: S
  blocked: S
}

export interface CatalogOfflineConfig<
  TRecord extends CatalogMirrorRecord<S>,
  TSyncItem extends { client_uuid: string; deleted_at: string | null; updated_at: string },
  TCreateData,
  TCreateResponse extends {
    id: number
    is_public: boolean
    parent_id: number | null
    updated_at: string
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
    /** 依 updated_at 游標分頁取得異動（所有 Public + 自己的 Private，含已刪除） */
    sync: (params: {
      since?: string
      page?: number
      per_page?: number
    }) => Promise<ApiResponse<PaginatedData<TSyncItem>>>
  }
  /** 本機草稿 → API create payload */
  toApiCreateData: (draft: TRecord) => TCreateData
  /** Pull sync 回應項目 → 本機鏡像列欄位（不含 syncStatus，一律由這裡統一補上 synced） */
  toMirrorRecord: (item: TSyncItem) => Omit<TRecord, 'syncStatus'>
  /** 離線關鍵字搜尋要比對哪些欄位；keyword 已經過 trim + toLowerCase */
  matchesSearch: (record: TRecord, normalizedKeyword: string) => boolean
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
  /** Partial 更新本機鏡像單一列的欄位；服務本機草稿的直接編輯，以及線上編輯成功後回頭同步
   *  本機快取，兩者共用同一支函式 */
  updateOffline: (clientUuid: string, fields: Partial<TInput>) => Promise<void>
  syncNow: () => Promise<void>
}

export interface CatalogOfflineStack<TRecord extends { syncStatus: string }, TInput> {
  createOfflineRecord: (input: TInput) => Promise<TRecord>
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
  pushAllPending: () => Promise<void>
  syncModuleKey: string
  syncFromServer: () => Promise<void>
  useCatalogSync: () => UseCatalogSyncReturn<TRecord, TInput>
}

const PER_PAGE = 100

export function createCatalogOfflineStack<
  TRecord extends CatalogMirrorRecord<S>,
  TInput extends object,
  TSyncItem extends { client_uuid: string; deleted_at: string | null; updated_at: string },
  TCreateData,
  TCreateResponse extends {
    id: number
    is_public: boolean
    parent_id: number | null
    updated_at: string
  },
  S extends string,
>(
  config: CatalogOfflineConfig<TRecord, TSyncItem, TCreateData, TCreateResponse, S>,
): CatalogOfflineStack<TRecord, TInput> {
  const tableHelpers = createMirrorTableHelpers<TRecord, S>(config.table)
  // 同一筆 clientUuid 的併發推送鎖：背景自動同步（syncOrchestrator.ts）與使用者操作觸發的
  // resolveServerId（例如把離線建立的項目立刻拿去記錄）可能對同一筆尚未推送的草稿同時呼叫
  // pushDraft，即使後端有 client_uuid 冪等保護、重複呼叫不會產生重複資料，仍會白白多打一次
  // API（finance transaction 情境下還會多鎖一次帳戶）。比照 request.ts::forcingReLoginPromise
  // 的單例 promise 模式，鍵改成每筆 clientUuid 各自一個（見 L-04 code review）。
  const inFlightPushes = new Map<string, Promise<CatalogPushOutcome>>()

  const createOfflineRecord = async (input: TInput): Promise<TRecord> => {
    const record = {
      clientUuid: crypto.randomUUID(),
      serverId: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: config.statuses.pendingCreate,
      updatedAt: new Date().toISOString(),
      ...input,
    } as unknown as TRecord
    await config.table.put(record)
    return record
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
    await config.table.update(clientUuid, {
      ...fields,
      updatedAt: new Date().toISOString(),
    } as never)
  }

  const updateImageUrl = async (clientUuid: string, imageUrl: string): Promise<void> => {
    await config.table.update(clientUuid, {
      imageUrl,
      updatedAt: new Date().toISOString(),
    } as never)
  }

  const attemptPushDraft = async (draft: TRecord): Promise<CatalogPushOutcome> => {
    try {
      const res = await config.api.create(config.toApiCreateData(draft))
      if (!res.result || !res.data) return 'skip'
      await markSynced(draft.clientUuid, {
        serverId: res.data.id,
        isPublic: res.data.is_public,
        parentId: res.data.parent_id,
        updatedAt: res.data.updated_at,
      })
      return 'ok'
    } catch (error) {
      if (error instanceof AppError && error.status === 0) return 'network-down'
      if (error instanceof AppError && error.status === 403) {
        await tableHelpers.setStatus(draft.clientUuid, config.statuses.blocked)
        return 'skip'
      }
      // 建立即分支上線後，同名同關鍵欄位的手打項目會改成自動 fork，正常情況不會再收到 409；
      // 保留這個分支給真正意外的衝突（例如伺服器端另有其他唯一性規則）。
      if (error instanceof AppError && error.status === 409) {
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

  const resolveServerId = (clientUuid: string): Promise<number | null> =>
    resolveServerIdByClientUuid(clientUuid, getByClientUuid, pushDraft)

  const pushAllPending = async (): Promise<void> => {
    const pending = await tableHelpers.listPending()
    for (const draft of pending) {
      const outcome = await pushDraft(draft)
      if (outcome === 'network-down') break
    }
  }

  const resolveByNumericId = async (numericId: number): Promise<TRecord | null> => {
    const records = await listCatalog()
    if (numericId > 0) {
      return records.find((r) => r.serverId === numericId) ?? null
    }
    return records.find((r) => localIdFromClientUuid(r.clientUuid) === numericId) ?? null
  }

  const resolveOnlineNumericId = async (numericId: number): Promise<number | null> => {
    if (numericId > 0) return numericId
    const record = await resolveByNumericId(numericId)
    if (!record) return null
    return resolveServerId(record.clientUuid)
  }

  async function readCursor(): Promise<string | null> {
    const meta = await offlineDb.syncMeta.get(config.syncModuleKey)
    return meta?.lastSyncedAt ?? null
  }

  async function writeCursor(lastSyncedAt: string): Promise<void> {
    await offlineDb.syncMeta.put({ module: config.syncModuleKey, lastSyncedAt })
  }

  async function applyPage(items: TSyncItem[]): Promise<string | null> {
    let latest: string | null = null
    for (const item of items) {
      if (item.deleted_at) {
        await config.table.delete(item.client_uuid)
      } else {
        const record = {
          ...config.toMirrorRecord(item),
          syncStatus: config.statuses.synced,
        } as TRecord
        await tableHelpers.upsertFromServer(record)
      }
      if (latest === null || item.updated_at > latest) {
        latest = item.updated_at
      }
    }
    return latest
  }

  /** 依游標分頁抓到抓完為止；公開目錄資料量可能不小，同一套邏輯處理首次全量同步與例行增量同步 */
  const syncFromServer = async (): Promise<void> => {
    const since = (await readCursor()) ?? undefined
    let page = 1

    for (;;) {
      const res = await config.api.sync({ since, page, per_page: PER_PAGE })
      if (!res.result || !res.data) break

      const items = res.data.items
      const latestInPage = await applyPage(items)
      if (latestInPage) {
        await writeCursor(latestInPage)
      }

      if (items.length < PER_PAGE) break
      page += 1
    }
  }

  function useCatalogSync(): UseCatalogSyncReturn<TRecord, TInput> {
    const { isOnline } = useOnlineStatus()
    const { isPwaStandalone } = useIsPwaStandalone()
    const isSyncing = ref(false)

    const syncSettingsStore = useSyncSettingsStore()
    const isSyncEnabled = computed(() => syncSettingsStore.isSyncEnabled(config.module))
    // 僅已安裝 PWA 才需要本機目錄快取，非 PWA 分頁一律視為已同步、不執行 pull（避免把伺服器資料
    // 寫進非 PWA 分頁的 Dexie，違反「本地儲存僅限 PWA」原則）。
    const shouldUseOnlinePath = computed(
      () => isPwaStandalone.value && isOnline.value && isSyncEnabled.value,
    )

    const searchOffline = async (keyword: string): Promise<TRecord[]> => searchCatalog(keyword)
    const listOffline = async (): Promise<TRecord[]> => listCatalog()
    const listOfflineByServerIds = async (serverIds: number[]): Promise<TRecord[]> =>
      listByServerIds(serverIds)
    const createOffline = async (input: TInput): Promise<TRecord> => createOfflineRecord(input)
    const updateOffline = async (clientUuid: string, fields: Partial<TInput>): Promise<void> => {
      await updateLocalFields(clientUuid, fields)
    }

    const syncNow = async (): Promise<void> => {
      if (isSyncing.value) return
      if (!shouldUseOnlinePath.value) return

      isSyncing.value = true
      try {
        await pushAllPending()
        try {
          await syncFromServer()
        } catch (error) {
          if (!(error instanceof AppError) || error.status !== 0) {
            showComposableApiErrorToast(error, config.syncErrorMessage)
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
      searchOffline,
      listOffline,
      listOfflineByServerIds,
      createOffline,
      updateOffline,
      syncNow,
    }
  }

  return {
    createOfflineRecord,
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
    useCatalogSync,
  }
}
