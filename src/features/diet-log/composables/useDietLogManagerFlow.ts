import type { ComputedRef, Ref } from 'vue'

import { useModuleSyncMode } from '@/core/offline/useModuleSyncMode'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useFoodCatalogSync } from '@/features/food-library/composables/useFoodCatalogSync'
import { mirrorToFoodItem } from '@/features/food-library/offline/mirrorToItem'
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
  const authStore = useAuthStore()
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
  const localAll = ref<FoodItem[]>([])
  const localLoading = ref(false)
  const localFormSubmitting = ref(false)
  const localQueryParams = reactive<FoodQueryParams>({
    keyword: '',
    page: 1,
    per_page: 12,
    scope: 'smart',
  })

  const refreshLocal = async (): Promise<void> => {
    localLoading.value = true
    try {
      const records = localQueryParams.keyword
        ? await foodSync.searchOffline(localQueryParams.keyword)
        : await foodSync.listOffline()
      localAll.value = records.map(mirrorToFoodItem)
    } finally {
      localLoading.value = false
    }
  }

  /** creator_id 為 null：本機手打尚未推送的自訂食物，一律視為「我的」 */
  const isMineLocally = (food: FoodItem): boolean =>
    food.creator_id === (authStore.user?.id ?? null) || food.creator_id === null

  const scopedLocalList = computed<FoodItem[]>(() => {
    if (localQueryParams.scope === 'mine') return localAll.value.filter(isMineLocally)
    if (localQueryParams.scope === 'all') return localAll.value.filter((food) => food.is_public)
    const mine = localAll.value.filter(isMineLocally)
    const publicOnes = localAll.value.filter((food) => food.is_public && !isMineLocally(food))
    return [...mine, ...publicOnes]
  })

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
          localAll.value = []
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
