// src/composables/useExerciseList.ts
import { useBaseList } from '@/composables/useBaseList.ts'
import type { ApiResponse } from '@/core/types'
import type { AxiosError } from 'axios'
import { ElMessage } from 'element-plus'
import { exerciseAPI } from '../api'
import type { ExerciseItem, ExerciseQueryParams } from '../types'

export function useExerciseList() {
  // 1. 繼承通用邏輯
  const {
    list: exerciseList, // 改名
    total: totalItems, // 改名
    queryParams,
    fetchData: fetchExercises, // 改名
    handleSearch,
    changePage,
    handleDelete: baseDelete, // 重新命名，因為我們要包裝它
    isLoading,
  } = useBaseList<ExerciseItem, ExerciseQueryParams>(exerciseAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  // 2. 客製化刪除邏輯 (處理 400 Foreign Key Error)
  const handleDelete = (id: number) => {
    // 呼叫通用的 baseDelete，但傳入 onError callback
    baseDelete(id, '刪除後無法復原，確定要繼續嗎？', (err: unknown) => {
      const error = err as AxiosError<ApiResponse>

      // ★★★ 攔截 400 錯誤 (資料被使用中) ★★★
      if (error.response && error.response.status === 400) {
        ElMessage.warning({
          message: '無法刪除：此動作已被包含在過往的訓練紀錄中。',
          duration: 5000,
          showClose: true,
        })
      } else {
        // 其他錯誤顯示預設訊息 (console error)
        console.error(error)
      }
    })
  }

  // 3. 初始化 (根據你的需求，可以選擇保留或移除，讓 View 層決定)
  /* 建議移除這段，改在 ExerciseLibraryView.vue 的 onMounted 呼叫 fetchExercises()
     這樣邏輯更靈活。
  */
  // onMounted(() => {
  //   fetchExercises()
  // })

  return {
    isLoading,
    exerciseList,
    totalItems,
    queryParams,
    fetchExercises,
    handleSearch,
    handleSortChange: handleSearch, // 相容別名
    changePage,
    handleDelete, // 回傳我們包裝過的版本
  }
}
