import type { ComputedRef, Ref } from 'vue'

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

  const {
    foodList,
    queryParams,
    handleSearch,
    isLoading,
    fetchFoods,
    totalItems,
    changePage,
    showFormDialog,
    isFormSubmitting,
    openCreate,
    submitForm,
  } = useFoodList()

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
        foodList.value = []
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
