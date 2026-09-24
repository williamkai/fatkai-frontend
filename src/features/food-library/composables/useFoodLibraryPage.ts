/**
 * 食物庫管理頁（FoodLibraryView）專用：本機優先讀取分流，比照
 * useDietLogManagerFlow.ts／ExerciseSelectorDrawer.vue 已驗證過的寫法。
 * useFoodList 本身維持純線上行為不變（useDietLogManagerFlow 等既有消費者仍直接使用它）。
 */
import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { isFoodReferencedLocally } from '@/features/diet-log/offline/mirrorRepository'
import { getByClientUuid, removeByClientUuid, updateImageUrl } from '../offline/mirrorRepository'
import { mirrorToFoodItem } from '../offline/mirrorToItem'
import type { FoodCatalogMirrorRecord, OfflineFoodInput } from '../offline/types'
import type { CreateFoodData, FoodItem, FoodQueryParams } from '../types'

/** CreateFoodData（表單/API 契約，snake_case）→ OfflineFoodInput（本機鏡像欄位，camelCase）
 *  的共用映射，本機新建／本機草稿編輯／線上編輯成功後 patch 本機快取三處共用 */
function toOfflineFoodFields(data: CreateFoodData): OfflineFoodInput {
  return {
    name: data.name,
    brand: data.brand ?? null,
    description: data.description ?? null,
    servingAmount: data.serving_amount ?? 1,
    servingUnit: data.serving_unit ?? 'g',
    totalServings: data.total_servings ?? 1,
    calories: data.calories,
    protein: data.protein,
    fat: data.fat,
    carbohydrates: data.carbohydrates,
    saturatedFat: data.saturated_fat ?? null,
    transFat: data.trans_fat ?? null,
    sugar: data.sugar ?? null,
    fiber: data.fiber ?? null,
    sodium: data.sodium ?? null,
  }
}

export interface UseFoodLibraryPageReturn {
  isLoading: Ref<boolean>
  foodList: Ref<FoodItem[]>
  totalItems: Ref<number>
  queryParams: FoodQueryParams
  fetchFoods: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  /** 使用者在「飲食紀錄搜尋捷徑」設定的關鍵字，食物庫沿用同一份偏好供快速點選查詢 */
  dietSearchKeywords: ComputedRef<string[]>
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingFood: Ref<FoodItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (food: FoodItem) => void
  submitForm: (data: CreateFoodData) => Promise<void>
  /** 離線模式下這筆能不能在本機直接刪除（從未推送過、且沒有本機飲食紀錄在用）；線上模式一律 false，
   *  由元件自己的 canDelete（creator/admin）判斷 */
  isLocallyDeletable: (clientUuid: string) => boolean
  /** 給 FoodCard／FoodListItem 的 local-deletable prop 用：已同步項目回傳 undefined（交給元件自己
   *  既有的線上 creator/admin 判斷），本機草稿才回傳明確的 true/false（見 isLocallyDeletable） */
  localDeleteVisibility: (clientUuid: string) => boolean | undefined
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕只在這裡是 true 時才該顯示 */
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  /** 目前是否讀本機目錄快取（離線、或使用者關閉同步開關時強制為 true） */
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
  /** 這一筆能不能上傳代表圖片：需同時開通 FOOD_LIB／FILES 模組；本機優先模式下還要看這筆本機
   *  鏡像記錄有沒有真正的伺服器 food_id——已同步項目照樣能傳，只有還沒推送的本機草稿不行
   *  （本機草稿沒有真正的伺服器 id，上傳這個動作本質上需要連線打 API）。逐筆判斷，用法比照
   *  localDeleteVisibility：`canUploadImage(food.client_uuid)`。 */
  canUploadImage: (clientUuid: string) => boolean
  isUploadingImage: Ref<boolean>
  /** 目前正在上傳圖片的 food.id；不是這筆就顯示成靜態上傳圖示，是這筆才顯示上傳中動畫 */
  uploadingFoodId: Ref<number | null>
  handleUploadImage: (id: number, file: File) => Promise<void>
}

export function useFoodLibraryPage(): UseFoodLibraryPageReturn {
  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.FOOD_LIB,
  )
  const foodSync = useFoodCatalogSync()
  const { dietSearchKeywords, ensureLoaded: ensurePreferencesLoaded } = useUserPreferences()

  const {
    foodList: onlineFoodList,
    totalItems: onlineTotalItems,
    queryParams: onlineQueryParams,
    fetchFoods: onlineFetchFoods,
    handleSearch: onlineHandleSearch,
    changePage: onlineChangePage,
    handleDelete: onlineHandleDelete,
    isLoading: onlineIsLoading,
    showFormDialog,
    editingFood,
    isFormSubmitting: onlineIsFormSubmitting,
    openCreate,
    openEdit: onlineOpenEdit,
    submitForm: onlineSubmitForm,
  } = useFoodList()

  // 本機優先分流：離線瀏覽食物庫直接查本地目錄快取，不打 API。保留原始 record（而非只留映射後的
  // FoodItem），smart scope 排除「已 fork 過的公開來源」需要 serverId／parentId，FoodItem.id
  // 是 localIdFromClientUuid 產生的合成值，對不上這兩個真實伺服器欄位。
  const localAllRecords = ref<FoodCatalogMirrorRecord[]>([])
  const localAll = computed<FoodItem[]>(() => localAllRecords.value.map(mirrorToFoodItem))
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<FoodQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
  })
  /** 從未推送過（serverId===null）且沒有本機飲食紀錄在用的 clientUuid 集合，見 isLocallyDeletable 說明 */
  const localDeletableSet = ref<Set<string>>(new Set())

  /** 只有從未推送過的項目才可能允許本機刪除；已同步過的目錄項目本質是唯讀 wiki 內容，
   *  刪除一律要走線上（有 creator/admin 權限與衝突處理），不在離線功能範圍內 */
  const computeDeletableSet = async (records: FoodCatalogMirrorRecord[]): Promise<Set<string>> => {
    const candidates = records.filter((record) => record.serverId === null)
    const checks = await Promise.all(
      candidates.map(async (record) => ({
        clientUuid: record.clientUuid,
        referenced: await isFoodReferencedLocally(record.clientUuid),
      })),
    )
    return new Set(checks.filter((check) => !check.referenced).map((check) => check.clientUuid))
  }

  const refreshLocal = async (): Promise<void> => {
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await foodSync.searchOffline(localQueryParams.keyword)
        : await foodSync.listOffline()
      localAllRecords.value = records
      localDeletableSet.value = await computeDeletableSet(records)
    } finally {
      localLoading.value = false
    }
  }

  const isLocallyDeletable = (clientUuid: string): boolean =>
    localDeletableSet.value.has(clientUuid)

  const findLocalRecord = (clientUuid: string): FoodCatalogMirrorRecord | undefined =>
    localAllRecords.value.find((r) => r.clientUuid === clientUuid)

  const localDeleteVisibility = (clientUuid: string): boolean | undefined => {
    if (!shouldUseLocalMirror.value) return undefined
    const record = findLocalRecord(clientUuid)
    if (record?.serverId != null) return undefined
    return isLocallyDeletable(clientUuid)
  }

  const authStore = useAuthStore()

  /**
   * 不依賴 authStore.user.id 比對：後端 pull sync（GET /v1/food-items/sync）已經只回傳
   * 「公開項目 OR 自己的私人項目」，本機鏡像裡只要 is_public=false 就必定是自己的，
   * 不需要、也不該再靠前端 session 欄位重新判斷一次身分。creator_id 為 null 則是本機手打
   * 尚未推送的自訂食物（一律先建成公開項目），同樣視為「我的」。
   */
  const isMineLocally = (record: FoodCatalogMirrorRecord): boolean =>
    !record.isPublic || record.creatorId === null

  /**
   * 只用來擴充 mine scope，涵蓋「建立即分支上線前的舊資料——自己建立過公開項目，但當時還沒有
   * 自動分支，至今仍未被自己 Fork 過」這個邊界案例；正常流程下新建立的公開項目都會在同一次操作
   * 內立刻自動分支，不會落到這裡。依賴 authStore.user.id：GET /v1/users/me 過去曾遺漏這個欄位
   * （已在後端修復，見 fatkai-api 8d664d3，但截至撰寫時尚未上線到 production）。id 不可靠時
   * 這裡永遠比對不到，純粹讓 mine scope 少看到這批舊資料，不會誤判、也不影響上面 isMineLocally
   * 這個完全不靠此欄位的主要判斷。
   */
  const isPublicCreatedByMe = (record: FoodCatalogMirrorRecord): boolean =>
    record.isPublic && record.creatorId === authStore.user?.id

  /**
   * scope 篩選對照後端 food_item_repo.py 的 _filter_mine_scope／_filter_all_scope／_filter_smart_scope：
   * - smart：我的私人 ∪（公開排除「我已經 Fork 過」的來源）——parentId 只有推送成功後才會由伺服器
   *   回填（見 mirrorRepository.ts 的 markSynced），推送前的草稿一律是 null，不會誤排除任何東西。
   * - mine：同 smart，但公開那段只留「建立者是我自己、且我還沒 Fork 過」的（排除他人建立的公開）。
   * - all：所有公開 ∪ 我的私人，不做 Fork 排除，單純聯集。
   */
  const scopedClientUuids = computed<Set<string>>(() => {
    const mineRecords = localAllRecords.value.filter(isMineLocally)
    const forkedFromServerIds = new Set(
      mineRecords.map((r) => r.parentId).filter((id): id is number => id !== null),
    )
    const notYetForkedByMe = (r: FoodCatalogMirrorRecord): boolean =>
      r.serverId === null || !forkedFromServerIds.has(r.serverId)

    if (localQueryParams.scope === 'mine') {
      const myPublicNotForked = localAllRecords.value.filter(
        (r) => isPublicCreatedByMe(r) && notYetForkedByMe(r),
      )
      return new Set([...mineRecords, ...myPublicNotForked].map((r) => r.clientUuid))
    }
    if (localQueryParams.scope === 'all') {
      const publicOnes = localAllRecords.value.filter((r) => r.isPublic)
      return new Set([...publicOnes, ...mineRecords].map((r) => r.clientUuid))
    }
    const publicOnes = localAllRecords.value.filter(
      (r) => r.isPublic && !isMineLocally(r) && notYetForkedByMe(r),
    )
    return new Set([...mineRecords, ...publicOnes].map((r) => r.clientUuid))
  })

  /**
   * 本機優先模式的排序：對照 FoodListToolbar.vue 實際會送出的 3 種 sort_by（updated_at／
   * calories／protein）；型別上允許但 UI 沒開放的 created_at 本機沒有對應資料，退回
   * updated_at，fat／carbohydrates 本機鏡像本來就有欄位，一併支援。
   */
  const sortLocalFoodList = (list: FoodItem[]): FoodItem[] => {
    const direction = localQueryParams.order === 'asc' ? 1 : -1
    const sortBy = localQueryParams.sort_by
    if (
      sortBy === 'calories' ||
      sortBy === 'protein' ||
      sortBy === 'fat' ||
      sortBy === 'carbohydrates'
    ) {
      return [...list].sort((a, b) => (a[sortBy] - b[sortBy]) * direction)
    }
    // updated_at 可能因為是舊資料（本次排序功能上線前就存在、還沒被下一次 pull/push/patch
    // 覆蓋過）而缺值，當最舊（空字串）處理，不對排序造成例外
    return [...list].sort((a, b) => {
      const av = a.updated_at || ''
      const bv = b.updated_at || ''
      if (av === bv) return 0
      return (av > bv ? 1 : -1) * direction
    })
  }

  const scopedLocalList = computed<FoodItem[]>(() =>
    sortLocalFoodList(
      localAll.value.filter((food) => scopedClientUuids.value.has(food.client_uuid)),
    ),
  )

  const localTotalItems = computed(() => scopedLocalList.value.length)
  const localFoodList = computed<FoodItem[]>(() => {
    const perPage = localQueryParams.per_page ?? 12
    const page = localQueryParams.page ?? 1
    const start = (page - 1) * perPage
    return scopedLocalList.value.slice(start, start + perPage)
  })

  const localSubmitForm = async (data: CreateFoodData): Promise<void> => {
    localFormSubmitting.value = true
    try {
      await foodSync.createOffline(toOfflineFoodFields(data))
      showFormDialog.value = false
      await refreshLocal()
      ElMessage.success('食物已新增（本機儲存，未同步）')
    } finally {
      localFormSubmitting.value = false
    }
  }

  /** 從未推送過的本機草稿：純本機 Dexie 寫入，還沒推上去、沒有跨使用者衝突風險，
   *  跟已同步項目的線上編輯（見 submitForm）是兩條不同的路 */
  const localUpdateForm = async (clientUuid: string, data: CreateFoodData): Promise<void> => {
    localFormSubmitting.value = true
    try {
      await foodSync.updateOffline(clientUuid, toOfflineFoodFields(data))
      showFormDialog.value = false
      editingFood.value = null
      await refreshLocal()
      ElMessage.success('食物已更新（本機儲存，未同步）')
    } finally {
      localFormSubmitting.value = false
    }
  }

  const foodList = computed(() =>
    shouldUseLocalMirror.value ? localFoodList.value : onlineFoodList.value,
  )
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
  )

  const fetchFoods = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await refreshLocal()
      return
    }
    await onlineFetchFoods()
  }
  const handleSearch = (): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = 1
      void refreshLocal()
      return
    }
    onlineHandleSearch()
  }
  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localQueryParams.page = page
      return
    }
    onlineChangePage(page)
  }

  /** 編輯中這一筆的 client_uuid：submitForm 送出線上編輯成功後，靠它把結果 patch 回本機鏡像
   *  （onlineSubmitForm 成功時會把 editingFood.value 清空，送出前得先把這個記下來） */
  const editingRecordClientUuid = ref<string | null>(null)

  /** 已同步項目（有真正的 serverId）一律走線上編輯，不管目前是不是本機優先讀取模式：
   *  submitForm 本來就已經對「editingFood.value 有值」的情況一律送線上，只是本機清單顯示的
   *  food.id 是本機合成負數 id，要先用 client_uuid 查回真正的 serverId 換掉才能送。
   *  本機草稿（serverId===null）維持原本的 food.id（負數），交給 submitForm 判斷走本機編輯。 */
  const openEdit = (food: FoodItem): void => {
    if (!shouldUseLocalMirror.value) {
      // 清掉先前本機模式留下的值，否則模式切回線上後送出，會把這筆的內容 patch 到舊的那一列
      editingRecordClientUuid.value = null
      onlineOpenEdit(food)
      return
    }
    const record = findLocalRecord(food.client_uuid)
    editingRecordClientUuid.value = food.client_uuid
    const resolvedFood = record?.serverId != null ? { ...food, id: record.serverId } : food
    onlineOpenEdit(resolvedFood)
  }

  /** 從未推送過、也沒有本機飲食紀錄在用的自訂食物，可以直接刪本機列；其餘（已同步的目錄項目、
   *  或被本機飲食紀錄引用中的草稿）一律導向連線後再試，不支援離線刪除 */
  const handleDeleteLocal = async (id: number): Promise<boolean> => {
    const food = localAll.value.find((item) => item.id === id)
    if (!food || !isLocallyDeletable(food.client_uuid)) {
      ElMessage.info('這筆食物已同步或正被本機飲食紀錄使用，離線狀態下無法刪除，請連線後再試')
      return false
    }
    return confirmAndDelete(
      async () => {
        // 對話框顯示期間可能剛好被同步走，關閉前再確認一次還是「從未推送」才真的刪
        const record = await getByClientUuid(food.client_uuid)
        if (!record || record.serverId !== null) {
          ElMessage.info('這筆食物已同步，離線狀態下無法刪除，請連線後再試')
          return false
        }
        await removeByClientUuid(food.client_uuid)
        await refreshLocal()
        return true
      },
      { message: `確定要刪除「${food.name}」嗎？`, successMessage: '已刪除本機食物' },
    )
  }

  /** 依這一筆是否已同步分流，而不是看整頁讀取模式：已同步項目（有真正的 serverId）一律走線上
   *  刪除，成功後直接把本機鏡像那一列也刪掉，不用等下次背景同步才會反映；本機草稿維持既有的
   *  handleDeleteLocal（未被引用才能刪） */
  const handleDelete = async (id: number): Promise<boolean | void> => {
    if (!shouldUseLocalMirror.value) {
      return onlineHandleDelete(id)
    }
    const food = localAll.value.find((item) => item.id === id)
    const record = food ? findLocalRecord(food.client_uuid) : undefined
    if (record?.serverId != null) {
      const ok = await onlineHandleDelete(record.serverId)
      if (ok) {
        await removeByClientUuid(record.clientUuid)
        await refreshLocal()
      }
      return ok
    }
    return handleDeleteLocal(id)
  }

  /** 已同步項目一律走線上編輯（editingFood.value.id 為正表示已解析出真正的 serverId，見
   *  openEdit）；線上送出成功後（useFoodList.ts 的 submitForm 只在成功時才把 showFormDialog
   *  設 false）直接把結果 patch 回本機鏡像那一列，不用再多打一次同步 API。本機草稿
   *  （editingFood.value.id 為負，即 localIdFromClientUuid 產生的合成 id）走本機編輯。 */
  const submitForm = async (data: CreateFoodData): Promise<void> => {
    if (!editingFood.value) {
      if (shouldUseLocalMirror.value) {
        await localSubmitForm(data)
      } else {
        await onlineSubmitForm(data)
      }
      return
    }
    if (editingFood.value.id < 0) {
      await localUpdateForm(editingFood.value.client_uuid, data)
      return
    }
    const clientUuid = editingRecordClientUuid.value
    await onlineSubmitForm(data)
    if (clientUuid && !showFormDialog.value) {
      await foodSync.updateOffline(clientUuid, toOfflineFoodFields(data))
      await refreshLocal()
    }
  }

  const { isUploading: isUploadingImage, uploadImage } = useFoodImageUpload(foodList)
  const hasUploadModulePermission = useCatalogUploadPermission(SystemModuleCode.FOOD_LIB)
  const canUploadImage = (clientUuid: string): boolean => {
    if (!hasUploadModulePermission.value) return false
    if (!shouldUseLocalMirror.value) return true
    return findLocalRecord(clientUuid)?.serverId != null
  }
  /** 目前是哪一筆（畫面上顯示的 food.id）在上傳，供元件判斷要在哪一顆按鈕顯示上傳中動畫，
   *  比照 AdminFoodView.vue 的 currentUploadId；isUploadingImage 本身是不分筆的全域鎖。 */
  const uploadingFoodId = ref<number | null>(null)
  /** 線上模式：food.id 本來就是真正的伺服器 id，直接送。本機優先模式：foodList 顯示的 id 是
   *  localIdFromClientUuid 合成的負數（見 mirrorToFoodItem.ts），要先換回這筆的真正 serverId
   *  才能打 API；換到的 url 也要另外 patch 回本機鏡像（樂觀更新是用傳入的 id 找 list 項目，
   *  合成 id 對不上剛才送出的 serverId，對不到會被跳過）。canUploadImage 已經保證這裡走到時
   *  一定是已同步項目，serverId 必定存在。 */
  const handleUploadImage = async (id: number, file: File): Promise<void> => {
    uploadingFoodId.value = id
    try {
      if (!shouldUseLocalMirror.value) {
        await uploadImage(id, file)
        return
      }
      const food = localAll.value.find((item) => item.id === id)
      const record = food ? findLocalRecord(food.client_uuid) : undefined
      if (record?.serverId == null) return
      const url = await uploadImage(record.serverId, file)
      if (url) {
        await updateImageUrl(record.clientUuid, url)
        await refreshLocal()
      }
    } finally {
      uploadingFoodId.value = null
    }
  }

  onMounted(() => {
    void fetchFoods()
    void ensurePreferencesLoaded()
  })

  return {
    isLoading,
    foodList,
    totalItems,
    queryParams,
    fetchFoods,
    handleSearch,
    changePage,
    dietSearchKeywords,
    handleDelete,
    showFormDialog,
    editingFood,
    isFormSubmitting,
    openCreate,
    openEdit,
    submitForm,
    isLocallyDeletable,
    localDeleteVisibility,
    isOnline: foodSync.isOnline,
    isPwaStandalone: foodSync.isPwaStandalone,
    isSyncing: foodSync.isSyncing,
    shouldReadLocalMirror: shouldUseLocalMirror,
    syncNow: foodSync.syncNow,
    canUploadImage,
    isUploadingImage,
    uploadingFoodId,
    handleUploadImage,
  }
}
