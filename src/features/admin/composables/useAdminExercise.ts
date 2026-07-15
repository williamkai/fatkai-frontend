import type { Ref } from 'vue'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { exerciseAPI } from '@/features/exercise-library/api'
import type { ExerciseItem, ExerciseQueryParams } from '@/features/exercise-library/types'
import { adminExercisesAPI } from '../api/exercises'

export interface UseAdminExerciseReturn {
  isLoading: Ref<boolean>
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  exerciseList: Ref<ExerciseItem[]>
  totalItems: Ref<number>
  queryParams: ExerciseQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  uploadImage: (id: number, file: File) => Promise<boolean>
  syncImages: (id: number) => Promise<void>
}

export function useAdminExercise(): UseAdminExerciseReturn {
  const {
    list: exerciseList,
    total: totalItems,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    isLoading,
  } = useBaseList<ExerciseItem, ExerciseQueryParams>(exerciseAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
    scope: 'all',
    sort_by: 'updated_at',
    order: 'desc',
  })

  const isUploading = ref(false)
  const isSyncing = ref(false)

  const uploadImage = async (id: number, file: File): Promise<boolean> => {
    isUploading.value = true
    try {
      const res = await adminExercisesAPI.upload(id, file)
      if (res.result) {
        ElMessage.success('圖片上傳成功')
        // 上傳成功後，更新本地列表中該動作的圖片 URL
        const exercise = exerciseList.value.find((e) => e.id === id)
        if (exercise) {
          exercise.image_url = res.data.url
        }
        return true
      }
      ElMessage.error(res.message || '圖片上傳失敗')
      return false
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '圖片上傳失敗')
      return false
    } finally {
      isUploading.value = false
    }
  }

  const syncImages = async (id: number): Promise<void> => {
    isSyncing.value = true
    try {
      const res = await adminExercisesAPI.syncForkImages(id)
      if (res.result) {
        ElMessage.success(`同步完成！已更新 ${res.data.updated_count} 個 Fork 的圖片`)
      } else {
        ElMessage.error(res.message || '同步失敗')
      }
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '同步失敗')
    } finally {
      isSyncing.value = false
    }
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    isUploading,
    isSyncing,
    exerciseList,
    totalItems,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    uploadImage,
    syncImages,
  }
}
