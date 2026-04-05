import { AppError } from '@/core/errors'
import { exerciseAPI } from '../api'
import type { ExerciseItem, ExerciseQueryParams, CreateExerciseData } from '../types'

export interface UseExerciseListOptions {
  /**
   * 為 true 時於 onMounted 自動拉列表。
   * 嵌入頁（訓練選擇抽屜、表單）應維持預設 false，避免掛載即打 API。
   */
  fetchListOnMount?: boolean
}

export function useExerciseList(options?: UseExerciseListOptions) {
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

  const createExercise = async (data: CreateExerciseData) => {
    try {
      await exerciseAPI.create(data)
      ElMessage.success('新增成功')
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('新增失敗')
      }
      return false
    }
  }

  const updateExercise = async (id: number, data: Partial<CreateExerciseData>) => {
    try {
      await exerciseAPI.update(id, data)
      ElMessage.success('更新成功')
      return true
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新失敗')
      }
      return false
    }
  }

  const handleDelete = (id: number) => {
    baseDelete(id, '刪除後無法復原，確定要繼續嗎？', (err: unknown) => {
      if (err instanceof AppError) {
        if (err.status === 400) {
          ElMessage.warning({
            message: '無法刪除：此動作已被包含在過往的訓練紀錄中。',
            duration: 5000,
            showClose: true,
          })
        } else if (!err.handled) {
          ElMessage.error('刪除失敗，請稍後再試')
        }
      }
    })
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
  }
}
