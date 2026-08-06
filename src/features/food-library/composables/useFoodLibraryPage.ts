/**
 * 食物庫管理頁（FoodLibraryView）專用：本機優先讀取分流，比照
 * useDietLogManagerFlow.ts／ExerciseSelectorDrawer.vue 已驗證過的寫法。
 * useFoodList 本身維持純線上行為不變（useDietLogManagerFlow 等既有消費者仍直接使用它）。
 */
import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { isFoodReferencedLocally } from '@/features/diet-log/offline/mirrorRepository'
import { getByClientUuid, removeByClientUuid } from '../offline/mirrorRepository'
import { mirrorToFoodItem } from '../offline/mirrorToItem'
import type { FoodCatalogMirrorRecord } from '../offline/types'
import type { CreateFoodData, FoodItem, FoodQueryParams } from '../types'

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
  /** 瀏覽器實際連線狀態，僅供 UI 顯示原因用 */
  isOnline: Ref<boolean>
  /** 裝置是否為已安裝的 PWA standalone；手動同步按鈕只在這裡是 true 時才該顯示 */
  isPwaStandalone: Ref<boolean>
  isSyncing: Ref<boolean>
  /** 目前是否讀本機目錄快取（離線、或使用者關閉同步開關時強制為 true） */
  shouldReadLocalMirror: ComputedRef<boolean>
  syncNow: () => Promise<void>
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

  const scopedLocalList = computed<FoodItem[]>(() =>
    localAll.value.filter((food) => scopedClientUuids.value.has(food.client_uuid)),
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
      await foodSync.createOffline({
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
      })
      showFormDialog.value = false
      await refreshLocal()
      ElMessage.success('食物已新增（本機儲存，未同步）')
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

  const openEdit = (food: FoodItem): void => {
    if (shouldUseLocalMirror.value) {
      ElMessage.info('離線瀏覽中，暫不支援編輯，請連線後再試')
      return
    }
    onlineOpenEdit(food)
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

  const handleDelete = (id: number): Promise<boolean | void> => {
    if (shouldUseLocalMirror.value) {
      return handleDeleteLocal(id)
    }
    return onlineHandleDelete(id)
  }

  const submitForm = async (data: CreateFoodData): Promise<void> => {
    if (shouldUseLocalMirror.value && !editingFood.value) {
      await localSubmitForm(data)
      return
    }
    await onlineSubmitForm(data)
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
    isOnline: foodSync.isOnline,
    isPwaStandalone: foodSync.isPwaStandalone,
    isSyncing: foodSync.isSyncing,
    shouldReadLocalMirror: shouldUseLocalMirror,
    syncNow: foodSync.syncNow,
  }
}
