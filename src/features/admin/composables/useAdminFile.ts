import type { ComputedRef, Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { validateMediaUpload } from '@/core/utils/imageUpload'
import { resolveApiUrl } from '@/core/utils/url'

import { adminFileAPI } from '../api'
import type {
  AdminFileItem,
  AdminFileQueryParams,
  FileBoundStatus,
  FileMediaType,
  FilePurpose,
} from '../types'

const FILE_OPERATION_IN_PROGRESS_MSG = '目前有檔案操作進行中，請稍後再試'

/** 素材庫檔案不綁任何內容，系統無從得知網址被貼在哪裡，刪除前必須講清楚後果。 */
const LIBRARY_DELETE_CONFIRM_MSG =
  '這是素材庫檔案，系統無法得知它的網址被引用在哪些地方。刪除後所有使用該網址的位置都會變成死連結，且無法復原。確定要刪除？'
const ATTACHMENT_DELETE_CONFIRM_MSG = '確定要刪除此檔案？此操作無法復原。'

export interface UseAdminFileReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isPurging: Ref<boolean>
  isDeleting: Ref<boolean>
  isUploading: Ref<boolean>
  isUpdatingPurpose: Ref<boolean>
  deletingFileId: Ref<number | null>
  list: Ref<AdminFileItem[]>
  total: Ref<number>
  queryParams: AdminFileQueryParams
  keywordInput: Ref<string>
  currentPageOrphanCount: ComputedRef<number>
  headerSummary: ComputedRef<string>
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  setBoundStatus: (status: FileBoundStatus) => void
  setMediaType: (mediaType: FileMediaType | null) => void
  searchByKeyword: () => void
  uploadFile: (file: File) => Promise<void>
  copyFileUrl: (file: AdminFileItem) => Promise<void>
  setPurpose: (file: AdminFileItem, purpose: FilePurpose) => Promise<void>
  deleteFile: (file: AdminFileItem) => Promise<void>
  purgeOrphans: () => Promise<void>
}

export function useAdminFile(): UseAdminFileReturn {
  const isPurging = ref(false)
  const isDeleting = ref(false)
  const isUploading = ref(false)
  const isUpdatingPurpose = ref(false)
  const deletingFileId = ref<number | null>(null)
  const keywordInput = ref('')

  const {
    isLoading,
    loadError,
    list,
    total,
    queryParams,
    fetchData,
    changePage: changeBasePage,
    handleDelete,
  } = useBaseList<AdminFileItem, AdminFileQueryParams>(adminFileAPI, {
    page: 1,
    per_page: 24,
    bound_status: 'all',
    keyword: '',
    media_type: null,
  })

  const isFileOperationInProgress = (): boolean => {
    return isPurging.value || isDeleting.value || isUploading.value || isUpdatingPurpose.value
  }

  const guardOperation = (): boolean => {
    if (isFileOperationInProgress()) {
      ElMessage.warning(FILE_OPERATION_IN_PROGRESS_MSG)
      return false
    }
    return true
  }

  const currentPageOrphanCount = computed(() => {
    return list.value.filter((file) => !file.is_bound && file.purpose !== 'library').length
  })

  const headerSummary = computed(() => {
    const count = total.value

    switch (queryParams.bound_status) {
      case 'orphan':
        return `共 ${count} 個孤兒檔案`
      case 'bound':
        return `共 ${count} 個已綁定檔案`
      case 'library':
        return `共 ${count} 個素材庫檔案`
      default:
        return `共 ${count} 個檔案`
    }
  })

  const reloadFromFirstPage = (): void => {
    queryParams.page = 1
    void fetchData()
  }

  const changePage = (page: number): void => {
    if (isFileOperationInProgress()) return

    changeBasePage(page)
  }

  const setBoundStatus = (status: FileBoundStatus): void => {
    if (isFileOperationInProgress()) return

    queryParams.bound_status = status
    reloadFromFirstPage()
  }

  const setMediaType = (mediaType: FileMediaType | null): void => {
    if (isFileOperationInProgress()) return

    queryParams.media_type = mediaType
    reloadFromFirstPage()
  }

  const searchByKeyword = (): void => {
    if (isFileOperationInProgress()) return

    queryParams.keyword = keywordInput.value.trim()
    reloadFromFirstPage()
  }

  const uploadFile = async (file: File): Promise<void> => {
    if (!guardOperation()) return

    const validationError = validateMediaUpload(file)
    if (validationError) {
      ElMessage.warning(validationError)
      return
    }

    isUploading.value = true

    try {
      const res = await adminFileAPI.upload(file)

      if (!res.result) {
        ElMessage.error(res.message || '上傳失敗')
        return
      }

      ElMessage.success('上傳成功')
      reloadFromFirstPage()
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '上傳失敗')
    } finally {
      isUploading.value = false
    }
  }

  const copyFileUrl = async (file: AdminFileItem): Promise<void> => {
    // 複製的是含 host 的絕對網址，貼到任何地方都能直接用；相對路徑只在本站有效
    const absoluteUrl = resolveApiUrl(file.url)

    try {
      await navigator.clipboard.writeText(absoluteUrl)
      ElMessage.success('網址已複製')
    } catch {
      // clipboard API 在非 HTTPS 或未授權時不可用，此時只能請使用者自行複製
      ElMessage.error('複製失敗，請手動複製網址')
    }
  }

  const setPurpose = async (file: AdminFileItem, purpose: FilePurpose): Promise<void> => {
    if (!guardOperation()) return

    isUpdatingPurpose.value = true

    try {
      const res = await adminFileAPI.updatePurpose(file.id, purpose)

      if (!res.result) {
        ElMessage.error(res.message || '用途更新失敗')
        return
      }

      ElMessage.success(purpose === 'library' ? '已收編為素材庫，不再被孤兒清除' : '已退回一般附件')
      void fetchData()
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '用途更新失敗')
    } finally {
      isUpdatingPurpose.value = false
    }
  }

  const deleteFile = async (file: AdminFileItem): Promise<void> => {
    if (!guardOperation()) return

    isDeleting.value = true
    deletingFileId.value = file.id

    try {
      await handleDelete(
        file.id,
        file.purpose === 'library' ? LIBRARY_DELETE_CONFIRM_MSG : ATTACHMENT_DELETE_CONFIRM_MSG,
      )
    } finally {
      isDeleting.value = false
      deletingFileId.value = null
    }
  }

  const purgeOrphans = async (): Promise<void> => {
    if (!guardOperation()) return

    isPurging.value = true

    try {
      let failedFiles: string[] = []
      await confirmAndDelete(
        async () => {
          const response = await adminFileAPI.purgeOrphans()
          if (!response.result) {
            ElMessage.error(response.message || '孤兒檔案清除失敗')
            return false
          }
          failedFiles = response.data?.failed_files ?? []
          return true
        },
        {
          message:
            '確定要清除全系統所有孤兒檔案？此操作與目前列表篩選無關，清除後無法復原。素材庫檔案不受影響。',
          successMessage: '孤兒檔案清除完成',
          afterSuccess: async () => {
            // DB 已刪除但磁碟殘留的檔案不會再出現在列表，必須提醒管理員手動清理
            if (failedFiles.length > 0) {
              ElMessage.warning(`有 ${failedFiles.length} 個檔案刪除失敗，請聯絡管理員手動清理`)
            }
            await fetchData()
          },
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
    loadError,
    isPurging,
    isDeleting,
    isUploading,
    isUpdatingPurpose,
    deletingFileId,
    list,
    total,
    queryParams,
    keywordInput,
    currentPageOrphanCount,
    headerSummary,
    fetchData,
    changePage,
    setBoundStatus,
    setMediaType,
    searchByKeyword,
    uploadFile,
    copyFileUrl,
    setPurpose,
    deleteFile,
    purgeOrphans,
  }
}
