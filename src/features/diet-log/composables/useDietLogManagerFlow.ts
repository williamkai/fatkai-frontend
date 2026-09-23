import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useFoodCatalogSync } from '@/features/food-library/composables/useFoodCatalogSync'
import { mirrorToFoodItem } from '@/features/food-library/offline/mirrorToItem'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import type { FoodItem, FoodQueryParams, CreateFoodData } from '@/features/food-library/types'
import type { BasketItem, BatchCreateDietLogData, MealType } from '../types'
import { useDietBasket } from './useDietBasket'

export interface UseDietLogManagerFlowOptions {
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
  recordDate: Ref<string>
  onSuccess: () => void | Promise<void>
}

export interface UseDietLogManagerFlowReturn {
  isManagerVisible: Ref<boolean>
  activeMealType: Ref<MealType>
  openAddDialog: (mealType: MealType) => void
  closeDrawer: () => void
  foodList: Ref<FoodItem[]>
  queryParams: FoodQueryParams
  isLoading: Ref<boolean>
  totalItems: Ref<number>
  changePage: (page: number) => void
  dietSearchKeywords: ComputedRef<string[]>
  basket: Ref<BasketItem[]>
  isBasketFull: ComputedRef<boolean>
  basketTotalCalories: ComputedRef<number>
  isBasketExpanded: Ref<boolean>
  isSubmitting: Ref<boolean>
  showFormDialog: Ref<boolean>
  isFormSubmitting: Ref<boolean>
  onKeywordInput: (val: string) => void
  handleClearKeyword: () => void
  handleKeywordChipSelect: (keyword: string) => void
  handleAddToBasket: (food: FoodItem) => void
  removeFromBasket: (index: number) => void
  updateBasketServing: (index: number, servingCount: number) => void
  handleBatchSave: () => Promise<void>
  openCreateDialog: () => void
  submitFoodForm: (data: CreateFoodData) => Promise<void>
}

export function useDietLogManagerFlow(
  options: UseDietLogManagerFlowOptions,
): UseDietLogManagerFlowReturn {
  const { createBatchLog, recordDate, onSuccess } = options

  const isManagerVisible = ref(false)
  const activeMealType = ref<MealType>('breakfast')

  // 未同步的模組沒有伺服器資料可讀，一律強制走本地；已同步時才看全域裝置讀取偏好，見 useModuleSyncMode.ts
  const { shouldReadLocalMirror: shouldUseLocalMirror } = useModuleSyncMode(
    SystemModuleCode.FOOD_LIB,
  )
  const foodSync = useFoodCatalogSync()

  const {
    foodList: onlineFoodList,
    queryParams: onlineQueryParams,
    handleSearch: onlineHandleSearch,
    isLoading: onlineIsLoading,
    fetchFoods: onlineFetchFoods,
    totalItems: onlineTotalItems,
    changePage: onlineChangePage,
    showFormDialog,
    isFormSubmitting: onlineIsFormSubmitting,
    openCreate,
    submitForm: onlineSubmitForm,
  } = useFoodList()

  // 本機優先分流：離線挑選食物（案例 A）直接查本地目錄快取，不打 API。比照
  // ExerciseSelectorDrawer.vue 的做法，關鍵字搜尋/部位快篩共用 keyword 欄位是既有 API contract 限制。
  // 保留原始 record（而非只留映射後的 FoodItem），smart scope 排除「已 fork 過的公開來源」
  // 需要 serverId／parentId，FoodItem.id 是 localIdFromClientUuid 產生的合成值，對不上這兩個
  // 真實伺服器欄位。比照 useFoodLibraryPage.ts 已驗證過的寫法。
  const localAllRecords = ref<FoodCatalogMirrorRecord[]>([])
  const localAll = computed<FoodItem[]>(() => localAllRecords.value.map(mirrorToFoodItem))
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<FoodQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  const refreshLocal = async (): Promise<void> => {
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await foodSync.searchOffline(localQueryParams.keyword)
        : await foodSync.listOffline()
      localAllRecords.value = records
    } finally {
      localLoading.value = false
    }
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
   * 本機優先模式的排序，比照 useFoodLibraryPage.ts 的 sortLocalFoodList：飲食紀錄新增框沒有
   * 排序 UI，固定用 queryParams 預設值（updated_at desc），確保跟食物庫預設排序一致。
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

  const localFetchFoods = async (): Promise<void> => {
    await refreshLocal()
  }
  const localHandleSearch = (): void => {
    localQueryParams.page = 1
    void refreshLocal()
  }
  const localChangePage = (page: number): void => {
    localQueryParams.page = page
  }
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
  const queryParams = useModeSwitchedReactive(
    () => shouldUseLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )
  const isLoading = computed(() =>
    shouldUseLocalMirror.value ? localLoading.value : onlineIsLoading.value,
  )
  const totalItems = computed(() =>
    shouldUseLocalMirror.value ? localTotalItems.value : onlineTotalItems.value,
  )
  const isFormSubmitting = computed(() =>
    shouldUseLocalMirror.value ? localFormSubmitting.value : onlineIsFormSubmitting.value,
  )

  const fetchFoods = async (): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localFetchFoods()
      return
    }
    await onlineFetchFoods()
  }
  const handleSearch = (): void => {
    if (shouldUseLocalMirror.value) {
      localHandleSearch()
      return
    }
    onlineHandleSearch()
  }
  const changePage = (page: number): void => {
    if (shouldUseLocalMirror.value) {
      localChangePage(page)
      return
    }
    onlineChangePage(page)
  }
  const submitForm = async (data: CreateFoodData): Promise<void> => {
    if (shouldUseLocalMirror.value) {
      await localSubmitForm(data)
      return
    }
    await onlineSubmitForm(data)
  }

  const {
    basket,
    isBasketFull,
    addToBasket,
    removeFromBasket,
    updateBasketServing,
    clearBasket,
    basketTotalCalories,
  } = useDietBasket()
  const { dietSearchKeywords, ensureLoaded } = useUserPreferences()

  const isBasketExpanded = ref(true)
  const isSubmitting = ref(false)

  let resetListTimeout: ReturnType<typeof setTimeout> | undefined

  const { schedule, flush } = useDebouncedCallback(() => {
    void handleSearch()
  })

  watch(isManagerVisible, async (isOpen) => {
    if (isOpen) {
      clearTimeout(resetListTimeout)
      clearBasket()
      queryParams.keyword = ''
      queryParams.scope = 'smart'
      isBasketExpanded.value = true
      await ensureLoaded()
      await fetchFoods()
    } else {
      resetListTimeout = setTimeout(() => {
        if (shouldUseLocalMirror.value) {
          localAllRecords.value = []
        } else {
          onlineFoodList.value = []
        }
      }, 300)
    }
  })

  const triggerSearch = (immediate = false): void => {
    if (immediate) {
      flush()
    } else {
      schedule()
    }
  }

  const onKeywordInput = (val: string): void => {
    queryParams.keyword = val
    triggerSearch(val === '')
  }

  const handleClearKeyword = (): void => {
    onKeywordInput('')
  }

  const handleKeywordChipSelect = (keyword: string): void => {
    if (queryParams.keyword === keyword) return
    queryParams.keyword = keyword
    triggerSearch(true)
  }

  const openAddDialog = (mealType: MealType): void => {
    activeMealType.value = mealType
    isManagerVisible.value = true
  }

  const closeDrawer = (): void => {
    isManagerVisible.value = false
  }

  const handleAddToBasket = (food: FoodItem): void => {
    addToBasket(food, recordDate.value)
    if (!isBasketExpanded.value) isBasketExpanded.value = true
  }

  const handleBatchSave = async (): Promise<void> => {
    if (basket.value.length === 0 || isSubmitting.value) return

    isSubmitting.value = true
    try {
      const submitItems = basket.value.map((item) => ({
        food_item_id: item.food_item_id,
        serving_count: item.serving_count,
        meal_type: activeMealType.value,
        record_at: item.record_at,
      }))

      const success = await createBatchLog({ items: submitItems })
      if (success) {
        await onSuccess()
        isManagerVisible.value = false
        clearBasket()
      }
    } finally {
      isSubmitting.value = false
    }
  }

  const openCreateDialog = (): void => {
    openCreate()
  }

  const submitFoodForm = async (data: CreateFoodData): Promise<void> => {
    await submitForm(data)
  }

  onBeforeUnmount(() => {
    clearTimeout(resetListTimeout)
  })

  return {
    isManagerVisible,
    activeMealType,
    openAddDialog,
    closeDrawer,
    foodList,
    queryParams,
    isLoading,
    totalItems,
    changePage,
    dietSearchKeywords,
    basket,
    isBasketFull,
    basketTotalCalories,
    isBasketExpanded,
    isSubmitting,
    showFormDialog,
    isFormSubmitting,
    onKeywordInput,
    handleClearKeyword,
    handleKeywordChipSelect,
    handleAddToBasket,
    removeFromBasket,
    updateBasketServing,
    handleBatchSave,
    openCreateDialog,
    submitFoodForm,
  }
}
