import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { validateImageUpload } from '@/core/utils/imageUpload'

import { adminExercisesAPI } from '../api/exercises'
import type { AdminExerciseItem, AdminExerciseQueryParams } from '../types'

const IMAGE_OPERATION_IN_PROGRESS_MSG = '目前有圖片操作進行中，請稍後再試'

export interface UseAdminExerciseReturn {
  isLoading: Ref<boolean>
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  exerciseList: Ref<AdminExerciseItem[]>
  totalItems: Ref<number>
  queryParams: AdminExerciseQueryParams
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
  } = useBaseList<AdminExerciseItem, AdminExerciseQueryParams>(adminExercisesAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
    is_public: null,
    creator_id: null,
    sort_by: 'updated_at',
    order: 'desc',
  })

  const isUploading = ref(false)
  const isSyncing = ref(false)

  const isImageOperationInProgress = (): boolean => {
    return isUploading.value || isSyncing.value
  }

  const uploadImage = async (id: number, file: File): Promise<boolean> => {
    if (isImageOperationInProgress()) {
      ElMessage.warning(IMAGE_OPERATION_IN_PROGRESS_MSG)
      return false
    }

    const validationError = validateImageUpload(file)
    if (validationError) {
      ElMessage.warning(validationError)
      return false
    }

    isUploading.value = true

    try {
      const res = await adminExercisesAPI.upload(id, file)

      if (res.result) {
        ElMessage.success('圖片上傳成功')

        const exercise = exerciseList.value.find((item) => item.id === id)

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
    if (isImageOperationInProgress()) {
      ElMessage.warning(IMAGE_OPERATION_IN_PROGRESS_MSG)
      return
    }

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
