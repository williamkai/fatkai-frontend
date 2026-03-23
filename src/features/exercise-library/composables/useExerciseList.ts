import type { ApiResponse } from '@/core/types'
import type { AxiosError } from 'axios'
import { exerciseAPI } from '../api'
import type { ExerciseItem, ExerciseQueryParams } from '../types'

export function useExerciseList() {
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

  const handleDelete = (id: number) => {
    baseDelete(id, '刪除後無法復原，確定要繼續嗎？', (err: unknown) => {
      const error = err as AxiosError<ApiResponse>

      if (error.response && error.response.status === 400) {
        ElMessage.warning({
          message: '無法刪除：此動作已被包含在過往的訓練紀錄中。',
          duration: 5000,
          showClose: true,
        })
      } else {
        console.error(error)
      }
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
    handleDelete,
  }
}
