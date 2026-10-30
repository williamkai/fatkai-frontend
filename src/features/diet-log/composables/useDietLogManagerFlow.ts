import type { ComputedRef, Ref } from 'vue'

import type { FoodItem, FoodQueryParams, CreateFoodData } from '@/features/food-library/types'
import type {
  BasketComparisonRow,
  BasketItem,
  BatchCreateDietLogData,
  DailyDietDashboard,
  MealType,
} from '../types'
import { buildBasketComparison } from '../utils/basketComparison'
import { useDietBasket } from './useDietBasket'

export interface UseDietLogManagerFlowOptions {
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
  recordDate: Ref<string>
  /** 所選日期的 dashboard，供購物籃對照目標；沒有資料時不顯示對照 */
  dashboard: Ref<DailyDietDashboard | null>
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
  /** 已吃 + 購物籃 vs 當日目標；沒有目標資料為 null */
  basketComparison: ComputedRef<BasketComparisonRow[] | null>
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
  /** 自訂新增的表單能不能一併附代表圖片（有 FOOD_LIB＋FILES 權限，且這次新增會先打 API） */
  canAttachFoodImage: ComputedRef<boolean>
  /** imageFile：自訂新增時一併選的代表圖片，建立成功後綁到公開根項目 */
  submitFoodForm: (data: CreateFoodData, imageFile?: File | null) => Promise<void>
}

export function useDietLogManagerFlow(
  options: UseDietLogManagerFlowOptions,
): UseDietLogManagerFlowReturn {
  const { createBatchLog, recordDate, dashboard, onSuccess } = options

  const isManagerVisible = ref(false)
  const activeMealType = ref<MealType>('breakfast')

  // 本機優先／線上分流、scope 篩選、排序（我的優先、關鍵字相關度）、分頁、本機優先新增都由
  // useFoodLibraryPage 負責，與食物庫頁共用同一套邏輯；這裡只管抽屜的開關與購物車。
  // autoFetch 關閉：抽屜開啟時才讀取，掛載飲食紀錄頁時不打 API。
  const {
    foodList,
    queryParams,
    isLoading,
    totalItems,
    fetchFoods,
    clearList,
    handleSearch,
    changePage,
    showFormDialog,
    isFormSubmitting,
    openCreate,
    submitForm,
    canAttachImageOnCreate: canAttachFoodImage,
  } = useFoodLibraryPage({ autoFetch: false })

  const {
    basket,
    isBasketFull,
    addToBasket,
    removeFromBasket,
    updateBasketServing,
    clearBasket,
    basketTotalCalories,
    basketTotals,
  } = useDietBasket()
  const basketComparison = computed(() =>
    buildBasketComparison(basketTotals.value, dashboard.value?.nutrition_target_comparison),
  )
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
        clearList()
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
      // 送出當下的快照：等待 API 期間使用者可能又加入或修改項目，成功後只能移除已送出的那些
      const submitted = [...basket.value]
      const submitItems = submitted.map((item) => ({
        food_item_id: item.food_item_id,
        serving_count: item.serving_count,
        meal_type: activeMealType.value,
        record_at: item.record_at,
        client_uuid: item.client_uuid,
      }))

      const success = await createBatchLog({ items: submitItems })
      if (success) {
        await onSuccess()
        isManagerVisible.value = false
        const unchanged =
          basket.value.length === submitted.length &&
          submitted.every((item, index) => basket.value[index] === item)
        if (unchanged) {
          clearBasket()
        } else {
          for (let index = basket.value.length - 1; index >= 0; index -= 1) {
            const item = basket.value[index]
            if (item && submitted.includes(item)) removeFromBasket(index)
          }
        }
      }
    } finally {
      isSubmitting.value = false
    }
  }

  const openCreateDialog = (): void => {
    openCreate()
  }

  const submitFoodForm = async (data: CreateFoodData, imageFile?: File | null): Promise<void> => {
    await submitForm(data, imageFile)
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
    basketComparison,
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
    canAttachFoodImage,
    submitFoodForm,
  }
}
