import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { exerciseAPI } from '../api'
import type { CreateExerciseData, ExerciseItem, ExerciseQueryParams } from '../types'

export interface UseExerciseListOptions {
  /**
   * 為 true 時於 onMounted 自動拉列表。
   * 嵌入頁（訓練選擇抽屜、表單）應維持預設 false，避免掛載即打 API。
   */
  fetchListOnMount?: boolean
}

export interface UseExerciseListReturn {
  isLoading: Ref<boolean>
  exerciseList: Ref<ExerciseItem[]>
  totalItems: Ref<number>
  queryParams: ExerciseQueryParams
  fetchExercises: () => Promise<void>
  handleSearch: () => void
  handleSortChange: () => void
  changePage: (page: number) => void
  createExercise: (data: CreateExerciseData) => Promise<boolean>
  updateExercise: (id: number, data: Partial<CreateExerciseData>) => Promise<boolean>
  handleDelete: (id: number) => Promise<boolean | void>
  showFormDialog: Ref<boolean>
  editingItem: Ref<ExerciseItem | null>
  isFormSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: ExerciseItem) => void
  submitForm: (data: CreateExerciseData) => Promise<void>
}

export function useExerciseList(options?: UseExerciseListOptions): UseExerciseListReturn {
  const {
    list: exerciseList,
    total: totalItems,
    queryParams,
    fetchData: fetchExercises,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<ExerciseItem, ExerciseQueryParams>(exerciseAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  const showFormDialog = ref(false)
  const editingItem = ref<ExerciseItem | null>(null)
  const isFormSubmitting = ref(false)

  const createExercise = async (data: CreateExerciseData): Promise<boolean> => {
    try {
      const response = await exerciseAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '新增失敗')
        return false
      }
      ElMessage.success('新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '新增失敗')
      return false
    }
  }

  const updateExercise = async (
    id: number,
    data: Partial<CreateExerciseData>,
  ): Promise<boolean> => {
    try {
      const response = await exerciseAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '更新失敗')
        return false
      }
      ElMessage.success('更新成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  const handleDelete = (id: number): Promise<boolean | void> => {
    return baseDelete(id, '刪除後無法復原，確定要繼續嗎？', (err: unknown) => {
      showComposableApiErrorToast(err, '刪除失敗，請稍後再試')
    })
  }

  const openCreate = (): void => {
    editingItem.value = null
    showFormDialog.value = true
  }

  const openEdit = (item: ExerciseItem): void => {
    editingItem.value = { ...item }
    showFormDialog.value = true
  }

  const submitForm = async (data: CreateExerciseData): Promise<void> => {
    if (isFormSubmitting.value) return
    isFormSubmitting.value = true
    try {
      const ok = editingItem.value?.id
        ? await updateExercise(editingItem.value.id, data)
        : await createExercise(data)
      if (!ok) return
      showFormDialog.value = false
      editingItem.value = null
      await fetchExercises()
    } finally {
      isFormSubmitting.value = false
    }
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchExercises()
    })
  }

  return {
    isLoading,
    exerciseList,
    totalItems,
    queryParams,
    fetchExercises,
    handleSearch,
    handleSortChange: handleSearch,
    changePage,
    createExercise,
    updateExercise,
    handleDelete,
    showFormDialog,
    editingItem,
    isFormSubmitting,
    openCreate,
    openEdit,
    submitForm,
  }
}
