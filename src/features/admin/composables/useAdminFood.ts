import type { Ref } from 'vue'

import { adminFoodItemsAPI } from '../api/fooditems'
import type { AdminFoodItem, AdminFoodItemQueryParams } from '../types'
import { useAdminImageUpload } from './useAdminImageUpload'

export interface UseAdminFoodReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  foodList: Ref<AdminFoodItem[]>
  totalItems: Ref<number>
  queryParams: AdminFoodItemQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  uploadImage: (id: number, file: File) => Promise<string | null>
  syncImages: (id: number) => Promise<void>
  bulkSyncImages: (label: string) => Promise<void>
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
    loadError,
  } = useBaseList<AdminFoodItem, AdminFoodItemQueryParams>(adminFoodItemsAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
    is_public: null,
    creator_id: null,
    sort_by: 'updated_at',
    order: 'desc',
  })

  const { isUploading, isSyncing, uploadImage, syncImages, bulkSyncImages } = useAdminImageUpload(
    adminFoodItemsAPI,
    foodList,
  )

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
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
    bulkSyncImages,
  }
}
