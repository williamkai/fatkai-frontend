/**
 * 目錄型管理頁（食物庫／動作庫）共用的本機優先讀取分流：scope 篩選、本機排序分頁、本機刪除、
 * openEdit／submitForm 線上／本機分流、圖片上傳分流。兩個 feature 原本各有一份幾乎逐行相同的
 * 實作（CAT-OPT-03），修一個 bug 要改兩次；差異只剩欄位映射、排序欄位、引用檢查與提示文字，
 * 由各 feature 的 use<Feature>LibraryPage 以設定物件帶入。
 */
import type { ComputedRef, Ref } from 'vue'

import type { UseCatalogImageUploadReturn } from '@/composables/useCatalogImageUpload'
import type { SystemModuleCode } from '@/core/types'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import {
  resolveCatalogScopeClientUuids,
  type CatalogScope,
  type CatalogScopeRecord,
} from '@/offline/mirror/catalogScope'
import { sortCatalogLocalList } from '@/offline/mirror/catalogLocalList'
import type { UseCatalogSyncReturn } from '@/offline/mirror/createCatalogOfflineStack'

export interface CatalogLibraryItem {
  id: number
  client_uuid: string
  name: string
  updated_at?: string | null
  /** 私人 fork 指向的公開根項目；公開根項目本身為 null */
  parent_id: number | null
}

export interface CatalogLibraryQuery {
  keyword?: string
  page?: number
  per_page?: number
  scope?: CatalogScope
  sort_by?: string
  order?: 'asc' | 'desc'
  /** 預設 true；smart 僅優先私人／草稿，all／mine 優先自己建立的項目，public／unused_public 無效 */
  mine_first?: boolean
}

/** 各 feature 線上清單 composable（useFoodList／useExerciseList）統一欄位名稱後的形狀 */
export interface CatalogLibraryOnlineList<TItem, TQuery, TCreate> {
  list: Ref<TItem[]>
  totalItems: Ref<number>
  queryParams: TQuery
  fetch: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<boolean | void>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  showFormDialog: Ref<boolean>
  editingItem: Ref<TItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: TItem) => void
  /** 新增成功回傳建立結果（私人 fork），編輯或失敗回傳 null */
  submitForm: (data: TCreate) => Promise<TItem | null>
}

export interface CatalogLibraryMessages {
  /** 畫面上的名稱，如「食物」「動作」，新增提示文字由 useCatalogLocalFirstCreate 組出 */
  itemLabel: string
  updated: string
  /** 本機草稿已同步或被本機紀錄引用中，無法離線刪除 */
  cannotDeleteLocally: string
  /** 確認對話框顯示期間剛好被同步走 */
  syncedDuringConfirm: string
  deletedLocally: string
}

export interface UseCatalogLibraryPageOptions<
  TItem extends CatalogLibraryItem,
  TRecord extends CatalogScopeRecord,
  TInput,
  TQuery extends CatalogLibraryQuery,
  TCreate,
> {
  moduleCode: SystemModuleCode
  online: CatalogLibraryOnlineList<TItem, TQuery, TCreate>
  sync: Pick<
    UseCatalogSyncReturn<TRecord, TInput>,
    | 'isOnline'
    | 'isPwaStandalone'
    | 'isSyncing'
    | 'searchOffline'
    | 'listOffline'
    | 'createOffline'
    | 'createOnlineFirst'
    | 'updateOffline'
    | 'syncNow'
  >
  getByClientUuid: (clientUuid: string) => Promise<TRecord | undefined>
  removeByClientUuid: (clientUuid: string) => Promise<unknown>
  updateImageUrl: (clientUuid: string, url: string) => Promise<unknown>
  mirrorToItem: (record: TRecord) => TItem
  /** 表單/API 契約（snake_case）→ 本機鏡像欄位（camelCase），本機新建／草稿編輯／線上編輯成功後 patch 共用 */
  toOfflineFields: (data: TCreate) => TInput
  /** 本機草稿是否被本機紀錄（飲食／訓練）引用中；引用中不可離線刪除 */
  isReferencedLocally: (clientUuid: string) => Promise<boolean>
  /** feature 自己支援的本機排序欄位回傳升冪比較函式；其餘（含 updated_at）回傳 null 走 updated_at 排序 */
  localComparator: (sortBy: TQuery['sort_by']) => ((a: TItem, b: TItem) => number) | null
  /** 本機優先模式下 scope 之外的額外篩選（如食物庫的廠商／通路／分類），對齊線上 API 的同名查詢參數；
   *  回傳 false 的列不顯示。函式內讀取的響應式資料（如廠商清單）變動時清單會自動重算。 */
  localFilter?: (record: TRecord, query: TQuery) => boolean
  /** 有關鍵字且為預設的最近更新排序時，名稱完全符合 > 開頭符合 > 包含 > 其他優先（對齊後端食物庫） */
  keywordRelevance?: boolean
  /** unused_public 範圍用：本機紀錄（如飲食紀錄）已引用過的伺服器 id；未提供視為都沒用過 */
  listUsedServerIds?: () => Promise<Set<number>>
  createImageUpload: (list: ComputedRef<TItem[]>) => UseCatalogImageUploadReturn
  messages: CatalogLibraryMessages
  /** 掛載時自動讀取第一頁；預設 true。嵌入頁（飲食紀錄抽屜、動作挑選抽屜）設 false，開啟時才自己呼叫 fetch */
  autoFetch?: boolean
}

export interface UseCatalogLibraryPageReturn<TItem, TQuery, TCreate> {
  isLoading: ComputedRef<boolean>
  /** 僅線上讀取模式可能為 true；本地鏡像不打 API */
  loadError: ComputedRef<boolean>
  list: ComputedRef<TItem[]>
  totalItems: ComputedRef<number>
  queryParams: TQuery
  fetch: () => Promise<void>
  /** 清空目前顯示的清單（線上清單與本機載入結果），供抽屜關閉後避免下次開啟閃現舊資料 */
  clearList: () => void
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingItem: Ref<TItem | null>
  isFormSubmitting: ComputedRef<boolean>
  openCreate: () => void
  openEdit: (item: TItem) => void
  /** imageFile：新增時一併選的代表圖片，只在 canAttachImageOnCreate 為 true 時才會處理 */
  submitForm: (data: TCreate, imageFile?: File | null) => Promise<void>
  isLocallyDeletable: (clientUuid: string) => boolean
  localDeleteVisibility: (clientUuid: string) => boolean | undefined
  isOnline: Ref<boolean>
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
  canUploadImage: (clientUuid: string) => boolean
  /** 新增表單能不能一併選代表圖片：要有上傳權限，且這次新增會先打 API（本機優先模式下離線或
   *  伺服器不可用時建的是本機草稿，還沒有伺服器 id 可以綁圖片） */
  canAttachImageOnCreate: ComputedRef<boolean>
  isUploadingImage: Ref<boolean>
  uploadingItemId: Ref<number | null>
  handleUploadImage: (id: number, file: File) => Promise<void>
}

export function useCatalogLibraryPage<
  TItem extends CatalogLibraryItem,
  TRecord extends CatalogScopeRecord,
  TInput,
  TQuery extends CatalogLibraryQuery,
  TCreate,
>(
  options: UseCatalogLibraryPageOptions<TItem, TRecord, TInput, TQuery, TCreate>,
): UseCatalogLibraryPageReturn<TItem, TQuery, TCreate> {
  const { online, sync, messages } = options
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(options.moduleCode)
  const { showFormDialog, editingItem, openCreate } = online

  // 本機優先分流：離線瀏覽直接查本地目錄快取，不打 API。保留原始 record（而非只留映射後的
  // item），smart scope 排除「已 fork 過的公開來源」需要 serverId／parentId，item.id
  // 是 localIdFromClientUuid 產生的合成值，對不上這兩個真實伺服器欄位。
  const localAllRecords = ref([]) as Ref<TRecord[]>
  const localAll = computed<TItem[]>(() => localAllRecords.value.map(options.mirrorToItem))
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
  }) as TQuery
  /** 從未推送過（serverId===null）且沒有本機紀錄在用的 clientUuid 集合，見 isLocallyDeletable 說明 */
  const localDeletableSet = ref<Set<string>>(new Set())
  const localUsedServerIds = ref<Set<number>>(new Set())
  /** 目前 localAllRecords 是用哪個關鍵字查出來的；相關度要跟著資料走，不能跟著輸入框，否則查詢進行中清單會先被新關鍵字重排 */
  const localLoadedKeyword = ref('')

  /** 只有從未推送過的項目才可能允許本機刪除；已同步過的目錄項目本質是唯讀 wiki 內容，
   *  刪除一律要走線上（有 creator/admin 權限與衝突處理），不在離線功能範圍內 */
  const computeDeletableSet = async (records: TRecord[]): Promise<Set<string>> => {
    const candidates = records.filter((record) => record.serverId === null)
    const checks = await Promise.all(
      candidates.map(async (record) => ({
        clientUuid: record.clientUuid,
        referenced: await options.isReferencedLocally(record.clientUuid),
      })),
    )
    return new Set(checks.filter((check) => !check.referenced).map((check) => check.clientUuid))
  }

  // latest-wins：重疊的 refresh 只有最新一次可寫入結果與 loading（L-089）
  let localRefreshGeneration = 0
  const refreshLocal = async (): Promise<void> => {
    const generation = ++localRefreshGeneration
    localLoading.value = true
    try {
      const queriedKeyword = localQueryParams.keyword ?? ''
      const records = queriedKeyword
        ? await sync.searchOffline(queriedKeyword)
        : await sync.listOffline()
      if (generation !== localRefreshGeneration) return
      const deletable = await computeDeletableSet(records)
      // 只有 unused_public 需要「已使用」集合；其餘範圍不額外掃描飲食／訓練紀錄鏡像，
      // 也避免它讀取失敗時連帶讓一般清單載入失敗
      const used =
        localQueryParams.scope === 'unused_public' && options.listUsedServerIds
          ? await options.listUsedServerIds()
          : new Set<number>()
      if (generation !== localRefreshGeneration) return
      localAllRecords.value = records
      localDeletableSet.value = deletable
      localUsedServerIds.value = used
      localLoadedKeyword.value = queriedKeyword
    } catch (error) {
      // 本機儲存讀取失敗（例如 IndexedDB 不可用）：保留舊清單並明確提示，不讓 rejection 外漏（L-095）
      if (generation === localRefreshGeneration) {
        console.warn('[useCatalogLibraryPage] 本機資料讀取失敗', error)
        ElMessage.error('本機資料讀取失敗，顯示的可能是舊資料，請稍後重試')
      }
    } finally {
      if (generation === localRefreshGeneration) localLoading.value = false
    }
  }

  const isLocallyDeletable = (clientUuid: string): boolean =>
    localDeletableSet.value.has(clientUuid)

  const findLocalRecord = (clientUuid: string): TRecord | undefined =>
    localAllRecords.value.find((r) => r.clientUuid === clientUuid)

  const localDeleteVisibility = (clientUuid: string): boolean | undefined => {
    if (!shouldUseLocalMirror.value) return undefined
    const record = findLocalRecord(clientUuid)
    if (record?.serverId != null) return undefined
    return isLocallyDeletable(clientUuid)
  }

  const authStore = useAuthStore()

  const scopedClientUuids = computed<Set<string>>(() =>
    resolveCatalogScopeClientUuids(
      localAllRecords.value,
      localQueryParams.scope,
      authStore.user?.id,
      localUsedServerIds.value,
    ),
  )

  const localRecordByClientUuid = computed(
    () => new Map(localAllRecords.value.map((record) => [record.clientUuid, record])),
  )

  const sortLocalList = (list: TItem[]): TItem[] =>
    sortCatalogLocalList(list, {
      recordByClientUuid: localRecordByClientUuid.value,
      currentUserId: authStore.user?.id,
      scope: localQueryParams.scope,
      order: localQueryParams.order,
      mineFirst: localQueryParams.mine_first,
      compare: options.localComparator(localQueryParams.sort_by),
      isDefaultSort:
        localQueryParams.sort_by === undefined || localQueryParams.sort_by === 'updated_at',
      loadedKeyword: localLoadedKeyword.value,
      enableRelevance: !!options.keywordRelevance,
    })

  const passesLocalFilter = (item: TItem): boolean => {
    if (!options.localFilter) return true
    const record = localRecordByClientUuid.value.get(item.client_uuid)
    return record ? options.localFilter(record, localQueryParams) : true
  }

  const scopedLocalList = computed<TItem[]>(() =>
    sortLocalList(
      localAll.value.filter(
        (item) => scopedClientUuids.value.has(item.client_uuid) && passesLocalFilter(item),
      ),
    ),
  )

  const localTotalItems = computed(() => scopedLocalList.value.length)
  const localList = computed<TItem[]>(() => {
    const perPage = localQueryParams.per_page ?? 12
    const page = localQueryParams.page ?? 1
    const start = (page - 1) * perPage
    return scopedLocalList.value.slice(start, start + perPage)
  })

  /** 本機優先模式的新增：連線正常先打 API（可一併附圖），離線才存本機草稿，見 useCatalogLocalFirstCreate */
  const localSubmitForm = async (data: TCreate, imageFile?: File | null): Promise<void> => {
    localFormSubmitting.value = true
    try {
      const created = await createLocalFirst(
        options.toOfflineFields(data),
        canAttachImageOnCreate.value ? imageFile : null,
      )
      if (!created) return
      showFormDialog.value = false
      await refreshLocal()
    } finally {
      localFormSubmitting.value = false
    }
  }

  /** 從未推送過的本機草稿：純本機 Dexie 寫入，還沒推上去、沒有跨使用者衝突風險，
   *  跟已同步項目的線上編輯（見 submitForm）是兩條不同的路 */
  const localUpdateForm = async (clientUuid: string, data: TCreate): Promise<void> => {
    localFormSubmitting.value = true
    try {
      await sync.updateOffline(clientUuid, options.toOfflineFields(data))
      showFormDialog.value = false
      editingItem.value = null
      await refreshLocal()
      ElMessage.success(messages.updated)
    } finally {
      localFormSubmitting.value = false
    }
  }

  const list = computed(() => (shouldUseLocalMirror.value ? localList.value : online.list.value))
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : online.totalItems.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    online.queryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : online.isLoading.value,
  )
  const loadError = computed(() => (shouldUseLocalMirror.value ? false : online.loadError.value))
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : online.isFormSubmitting.value,
  )

  const fetch = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await refreshLocal()
      return
    }
    await online.fetch()
  }
  const handleSearch = (): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = 1
      void refreshLocal()
      return
    }
    online.handleSearch()
  }
  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = page
      return
    }
    online.changePage(page)
  }

  /** 編輯中這一筆的 client_uuid：submitForm 送出線上編輯成功後，靠它把結果 patch 回本機鏡像
   *  （online.submitForm 成功時會把 editingItem.value 清空，送出前得先把這個記下來） */
  const editingRecordClientUuid = ref<string | null>(null)

  /** 已同步項目（有真正的 serverId）一律走線上編輯，不管目前是不是本機優先讀取模式：
   *  submitForm 本來就已經對「editingItem.value 有值」的情況一律送線上，只是本機清單顯示的
   *  item.id 是本機合成負數 id，要先用 client_uuid 查回真正的 serverId 換掉才能送。
   *  本機草稿（serverId===null）維持原本的 item.id（負數），交給 submitForm 判斷走本機編輯。 */
  const openEdit = (item: TItem): void => {
    if (!shouldUseLocalMirror.value) {
      // 清掉先前本機模式留下的值，否則模式切回線上後送出，會把這筆的內容 patch 到舊的那一列
      editingRecordClientUuid.value = null
      online.openEdit(item)
      return
    }
    const record = findLocalRecord(item.client_uuid)
    editingRecordClientUuid.value = item.client_uuid
    const resolvedItem = record?.serverId != null ? { ...item, id: record.serverId } : item
    online.openEdit(resolvedItem)
  }

  /** 從未推送過、也沒有本機紀錄在用的自訂項目，可以直接刪本機列；其餘（已同步的目錄項目、
   *  或被本機紀錄引用中的草稿）一律導向連線後再試，不支援離線刪除 */
  const handleDeleteLocal = async (id: number): Promise<boolean> => {
    const item = localAll.value.find((entry) => entry.id === id)
    if (!item || !isLocallyDeletable(item.client_uuid)) {
      ElMessage.info(messages.cannotDeleteLocally)
      return false
    }
    return confirmAndDelete(
      async () => {
        // 對話框顯示期間可能剛好被同步走，關閉前再確認一次還是「從未推送」才真的刪
        const record = await options.getByClientUuid(item.client_uuid)
        if (!record || record.serverId !== null) {
          ElMessage.info(messages.syncedDuringConfirm)
          return false
        }
        // 對話框顯示期間也可能有新的紀錄開始引用它（M-004）：以刪除當下的引用狀態為準，而不是開啟時的快取
        if (await options.isReferencedLocally(item.client_uuid)) {
          ElMessage.info(messages.cannotDeleteLocally)
          await refreshLocal()
          return false
        }
        await options.removeByClientUuid(item.client_uuid)
        await refreshLocal()
        return true
      },
      { message: `確定要刪除「${item.name}」嗎？`, successMessage: messages.deletedLocally },
    )
  }

  /** 依這一筆是否已同步分流，而不是看整頁讀取模式：已同步項目（有真正的 serverId）一律走線上
   *  刪除，成功後直接把本機鏡像那一列也刪掉，不用等下次背景同步才會反映；本機草稿維持既有的
   *  handleDeleteLocal（未被引用才能刪） */
  const handleDelete = async (id: number): Promise<boolean | void> => {
    if (!shouldUseLocalMirror.value) {
      return online.handleDelete(id)
    }
    const item = localAll.value.find((entry) => entry.id === id)
    const record = item ? findLocalRecord(item.client_uuid) : undefined
    if (record?.serverId != null) {
      const ok = await online.handleDelete(record.serverId)
      if (ok) {
        await options.removeByClientUuid(record.clientUuid)
        await refreshLocal()
      }
      return ok
    }
    return handleDeleteLocal(id)
  }

  /** 已同步項目一律走線上編輯（editingItem.value.id 為正表示已解析出真正的 serverId，見
   *  openEdit）；線上送出成功後（線上清單 composable 的 submitForm 只在成功時才把 showFormDialog
   *  設 false）直接把結果 patch 回本機鏡像那一列，不用再多打一次同步 API。本機草稿
   *  （editingItem.value.id 為負，即 localIdFromClientUuid 產生的合成 id）走本機編輯。 */
  const submitForm = async (data: TCreate, imageFile?: File | null): Promise<void> => {
    if (!editingItem.value) {
      if (shouldUseLocalMirror.value) {
        await localSubmitForm(data, imageFile)
        return
      }
      const created = await online.submitForm(data)
      if (created && imageFile && canAttachImageOnCreate.value) {
        await attachImageToCreated(created, imageFile)
      }
      return
    }
    if (editingItem.value.id < 0) {
      await localUpdateForm(editingItem.value.client_uuid, data)
      return
    }
    const clientUuid = editingRecordClientUuid.value
    await online.submitForm(data)
    if (clientUuid && !showFormDialog.value) {
      await sync.updateOffline(clientUuid, options.toOfflineFields(data))
      await refreshLocal()
    }
  }

  const { isUploading: isUploadingImage, uploadImage } = options.createImageUpload(list)
  const { canCreateOnline, createLocalFirst } = useCatalogLocalFirstCreate<TRecord, TInput>({
    moduleCode: options.moduleCode,
    itemLabel: messages.itemLabel,
    createOffline: sync.createOffline,
    createOnlineFirst: sync.createOnlineFirst,
    uploadImage,
    updateImageUrl: options.updateImageUrl,
  })
  const hasUploadModulePermission = useCatalogUploadPermission(options.moduleCode)
  const canUploadImage = (clientUuid: string): boolean => {
    if (!hasUploadModulePermission.value) return false
    if (!shouldUseLocalMirror.value) return true
    return findLocalRecord(clientUuid)?.serverId != null
  }
  /** 目前是哪一筆（畫面上顯示的 item.id）在上傳，供元件判斷要在哪一顆按鈕顯示上傳中動畫；
   *  isUploadingImage 本身是不分筆的全域鎖。 */
  const uploadingItemId = ref<number | null>(null)
  /** 線上模式：item.id 本來就是真正的伺服器 id，直接送。本機優先模式：list 顯示的 id 是
   *  localIdFromClientUuid 合成的負數，要先換回這筆的真正 serverId 才能打 API；換到的 url
   *  也要另外 patch 回本機鏡像（樂觀更新是用傳入的 id 找 list 項目，合成 id 對不上剛才送出的
   *  serverId，對不到會被跳過）。canUploadImage 已經保證這裡走到時一定是已同步項目。 */
  const handleUploadImage = async (id: number, file: File): Promise<void> => {
    uploadingItemId.value = id
    try {
      if (!shouldUseLocalMirror.value) {
        await uploadImage(id, file)
        return
      }
      const item = localAll.value.find((entry) => entry.id === id)
      const record = item ? findLocalRecord(item.client_uuid) : undefined
      if (record?.serverId == null) return
      const url = await uploadImage(record.serverId, file)
      if (url) {
        // 圖片已上傳成功：本機鏡像寫入失敗（例如 IndexedDB 配額不足）不能讓整個操作拋出，
        // 提示後下次同步會收斂（L-077）
        try {
          await options.updateImageUrl(record.clientUuid, url)
          await refreshLocal()
        } catch (mirrorError) {
          console.warn('[useCatalogLibraryPage] 圖片已上傳，但本機鏡像更新失敗', mirrorError)
          ElMessage.warning('圖片已上傳，但本機資料尚未更新，同步後會顯示')
        }
      }
    } finally {
      // 只清自己的標記：另一筆較晚開始的上傳仍在進行時不能被清掉（L-092）
      if (uploadingItemId.value === id) uploadingItemId.value = null
    }
  }

  const { canAttachImageOnCreate, attachImageToCreated: attachImage } = useCatalogCreateImageAttach(
    {
      moduleCode: options.moduleCode,
      isLocalCreate: () => shouldUseLocalMirror.value && !canCreateOnline.value,
      uploadImage,
      refresh: online.fetch,
    },
  )
  /** 新增後綁定代表圖片（流程見 useCatalogCreateImageAttach），上傳期間讓新卡片顯示上傳中動畫 */
  const attachImageToCreated = async (created: TItem, file: File): Promise<void> => {
    uploadingItemId.value = created.id
    try {
      await attachImage(created, file)
    } finally {
      if (uploadingItemId.value === created.id) uploadingItemId.value = null
    }
  }

  const clearList = (): void => {
    localAllRecords.value = []
    online.list.value = []
  }

  if (options.autoFetch !== false) {
    onMounted(() => {
      void fetch()
    })
  }

  return {
    isLoading,
    loadError,
    list,
    totalItems,
    queryParams,
    fetch,
    clearList,
    handleSearch,
    changePage,
    handleDelete,
    showFormDialog,
    editingItem,
    isFormSubmitting,
    openCreate,
    openEdit,
    submitForm,
    isLocallyDeletable,
    localDeleteVisibility,
    isOnline: sync.isOnline,
    isPwaStandalone: sync.isPwaStandalone,
    isSyncing: sync.isSyncing,
    shouldReadLocalMirror: shouldUseLocalMirror,
    syncNow: sync.syncNow,
    canUploadImage,
    canAttachImageOnCreate,
    isUploadingImage,
    uploadingItemId,
    handleUploadImage,
  }
}
