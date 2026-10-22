import type { Ref } from 'vue'

import { adminExercisesAPI } from '../api/exercises'
import type { AdminExerciseItem, AdminExerciseQueryParams } from '../types'
import { useAdminImageUpload } from './useAdminImageUpload'

export interface UseAdminExerciseReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isUploading: Ref<boolean>
  isSyncing: Ref<boolean>
  exerciseList: Ref<AdminExerciseItem[]>
  totalItems: Ref<number>
  queryParams: AdminExerciseQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  uploadImage: (id: number, file: File) => Promise<string | null>
  syncImages: (id: number) => Promise<void>
  bulkSyncImages: (label: string) => Promise<void>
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
    loadError,
  } = useBaseList<AdminExerciseItem, AdminExerciseQueryParams>(adminExercisesAPI, {
    page: 1,
    per_page: 10,
    keyword: '',
    is_public: null,
    creator_id: null,
    sort_by: 'updated_at',
    order: 'desc',
  })

  const { isUploading, isSyncing, uploadImage, syncImages, bulkSyncImages } = useAdminImageUpload(
    adminExercisesAPI,
    exerciseList,
  )

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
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
    bulkSyncImages,
  }
}
