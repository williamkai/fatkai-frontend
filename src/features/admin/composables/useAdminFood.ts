import type { Ref } from 'vue'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminFoodItemsAPI } from '../api/fooditems'
import type { AdminFoodItem, AdminFoodItemQueryParams } from '../types'

export interface UseAdminFoodReturn {
  isLoading: Ref<boolean>
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  foodList: Ref<AdminFoodItem[]>
  totalItems: Ref<number>
  queryParams: AdminFoodItemQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  uploadImage: (id: number, file: File) => Promise<boolean>
  syncImages: (id: number) => Promise<void>
}

export function useAdminFood(): UseAdminFoodReturn {
  const {
    list: foodList,
    total: totalItems,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    isLoading,
  } = useBaseList<AdminFoodItem, AdminFoodItemQueryParams>(adminFoodItemsAPI, {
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

  const uploadImage = async (id: number, file: File): Promise<boolean> => {
    isUploading.value = true
    try {
      const res = await adminFoodItemsAPI.upload(id, file)
      if (res.result) {
        ElMessage.success('圖片上傳成功')
        // 上傳成功後，更新本地列表中該食物的圖片 URL
        const food = foodList.value.find((f) => f.id === id)
        if (food) {
          food.image_url = res.data.url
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
      const res = await adminFoodItemsAPI.syncForkImages(id)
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
    foodList,
    totalItems,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    uploadImage,
    syncImages,
  }
}
