import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { foodItemAPI } from '../api'
import type { CreateFoodData, FoodItem, FoodQueryParams, UpdateFoodData } from '../types'

export interface UseFoodListOptions {
  /**
   * 為 true 時於 onMounted 自動拉列表。
   * 嵌入頁（如飲食紀錄抽屜、表單）應維持預設 false，避免掛載即打 API。
   */
  fetchListOnMount?: boolean
}

export interface UseFoodListReturn {
  isLoading: Ref<boolean>
  foodList: Ref<FoodItem[]>
  totalItems: Ref<number>
  queryParams: FoodQueryParams
  fetchFoods: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createFood: (data: CreateFoodData) => Promise<boolean>
  updateFood: (id: number, data: UpdateFoodData) => Promise<boolean>
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingFood: Ref<FoodItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (food: FoodItem) => void
  submitForm: (data: CreateFoodData) => Promise<void>
}

export function useFoodList(options?: UseFoodListOptions): UseFoodListReturn {
  const {
    list: foodList,
    total: totalItems,
    queryParams,
    fetchData: fetchFoods,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<FoodItem, FoodQueryParams>(foodItemAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  const showFormDialog = ref(false)
  const editingFood = ref<FoodItem | null>(null)
  const isFormSubmitting = ref(false)

  const createFood = async (data: CreateFoodData): Promise<boolean> => {
    try {
      const response = await foodItemAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '新增失敗')
        return false
      }
      ElMessage.success('新增成功！')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '新增失敗')
      return false
    }
  }

  const updateFood = async (id: number, data: UpdateFoodData): Promise<boolean> => {
    try {
      const response = await foodItemAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
      ElMessage.success('更新成功！')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  const handleDelete = (id: number): Promise<boolean | void> => {
    return baseDelete(id, '確定要刪除這個食物嗎？', (err: unknown) => {
      showComposableApiErrorToast(err, '刪除失敗，請稍後再試')
    })
  }

  const openCreate = (): void => {
    editingFood.value = null
    showFormDialog.value = true
  }

  const openEdit = (food: FoodItem): void => {
    editingFood.value = { ...food }
    showFormDialog.value = true
  }

  const submitForm = async (data: CreateFoodData): Promise<void> => {
    if (isFormSubmitting.value) return
    isFormSubmitting.value = true
    try {
      const ok = editingFood.value?.id
        ? await updateFood(editingFood.value.id, data)
        : await createFood(data)
      if (!ok) return
      showFormDialog.value = false
      editingFood.value = null
      await fetchFoods()
    } finally {
      isFormSubmitting.value = false
    }
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchFoods()
    })
  }

  return {
    isLoading,
    foodList,
    totalItems,
    queryParams,
    fetchFoods,
    handleSearch,
    changePage,
    createFood,
    updateFood,
    handleDelete,
    showFormDialog,
    editingFood,
    isFormSubmitting,
    openCreate,
    openEdit,
    submitForm,
  }
}
