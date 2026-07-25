import type { ComputedRef, Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'

import { adminFileAPI } from '../api'
import type { AdminFileItem, AdminFileQueryParams, FileBoundStatus } from '../types'

const FILE_OPERATION_IN_PROGRESS_MSG = '目前有檔案操作進行中，請稍後再試'

export interface UseAdminFileReturn {
  isLoading: Ref<boolean>
  isPurging: Ref<boolean>
  isDeleting: Ref<boolean>
  deletingFileId: Ref<number | null>
  list: Ref<AdminFileItem[]>
  total: Ref<number>
  queryParams: {
    page?: number
    per_page?: number
    bound_status?: FileBoundStatus
  }
  currentPageOrphanCount: ComputedRef<number>
  headerSummary: ComputedRef<string>
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  setBoundStatus: (status: FileBoundStatus) => void
  deleteFile: (id: number) => Promise<void>
  purgeOrphans: () => Promise<void>
}

export function useAdminFile(): UseAdminFileReturn {
  const isPurging = ref(false)
  const isDeleting = ref(false)
  const deletingFileId = ref<number | null>(null)

  const {
    isLoading,
    list,
    total,
    queryParams,
    fetchData,
    changePage: changeBasePage,
    handleDelete,
  } = useBaseList<AdminFileItem, AdminFileQueryParams>(adminFileAPI, {
    page: 1,
    per_page: 20,
    bound_status: 'all',
  })

  const isFileOperationInProgress = (): boolean => {
    return isPurging.value || isDeleting.value
  }

  const currentPageOrphanCount = computed(() => {
    return list.value.filter((file) => !file.is_bound).length
  })

  const headerSummary = computed(() => {
    const count = total.value

    switch (queryParams.bound_status) {
      case 'orphan':
        return `共 ${count} 個孤兒檔案`
      case 'bound':
        return `共 ${count} 個已綁定檔案`
      default:
        return `共 ${count} 個檔案`
    }
  })

  const changePage = (page: number): void => {
    if (isFileOperationInProgress()) return

    changeBasePage(page)
  }

  const setBoundStatus = (status: FileBoundStatus): void => {
    if (isFileOperationInProgress()) return

    queryParams.bound_status = status
    queryParams.page = 1
    void fetchData()
  }

  const deleteFile = async (id: number): Promise<void> => {
    if (isFileOperationInProgress()) {
      ElMessage.warning(FILE_OPERATION_IN_PROGRESS_MSG)
      return
    }

    isDeleting.value = true
    deletingFileId.value = id

    try {
      await handleDelete(id, '確定要刪除此檔案？此操作無法復原。')
    } finally {
      isDeleting.value = false
      deletingFileId.value = null
    }
  }

  const purgeOrphans = async (): Promise<void> => {
    if (isFileOperationInProgress()) {
      ElMessage.warning(FILE_OPERATION_IN_PROGRESS_MSG)
      return
    }

    isPurging.value = true

    try {
      await confirmAndDelete(
        async () => {
          const response = await adminFileAPI.purgeOrphans()
          if (!response.result) {
            ElMessage.error(response.message || '孤兒檔案清除失敗')
            return false
          }
          return true
        },
        {
          message: '確定要清除全系統所有孤兒檔案？此操作與目前列表篩選無關，清除後無法復原。',
          successMessage: '孤兒檔案清除完成',
          afterSuccess: () => fetchData(),
        },
      )
    } finally {
      isPurging.value = false
    }
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    isPurging,
    isDeleting,
    deletingFileId,
    list,
    total,
    queryParams,
    currentPageOrphanCount,
    headerSummary,
    fetchData,
    changePage,
    setBoundStatus,
    deleteFile,
    purgeOrphans,
  }
}
