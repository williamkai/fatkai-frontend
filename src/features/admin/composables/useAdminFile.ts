import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { adminFileAPI } from '../api'
import type { AdminFileItem } from '../types'

export function useAdminFile() {
  const isLoading = ref(false)
  const isPurging = ref(false)
  const files = ref<AdminFileItem[]>([])

  const fetchFiles = async () => {
    isLoading.value = true
    try {
      const res = await adminFileAPI.list()
      if (res.result) {
        files.value = res.data
      }
    } catch (error) {
      files.value = []
      showComposableApiErrorToast(error, '載入檔案清單失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      isLoading.value = false
    }
  }

  const deleteFile = async (id: number) => {
    return confirmAndDelete(
      async () => {
        await adminFileAPI.delete(id)
      },
      {
        message: '確定要刪除此檔案？此操作無法復原。',
        successMessage: '檔案已刪除',
        afterSuccess: () => fetchFiles(),
      },
    )
  }

  const purgeOrphans = async () => {
    isPurging.value = true
    try {
      return await confirmAndDelete(
        async () => {
          await adminFileAPI.purgeOrphans()
        },
        {
          message: '確定要清除所有孤兒檔案？這些檔案未綁定任何資源，清除後無法復原。',
          successMessage: '孤兒檔案清除完成',
          afterSuccess: () => fetchFiles(),
        },
      )
    } finally {
      isPurging.value = false
    }
  }

  const orphanCount = computed(() => files.value.filter((f) => !f.is_bound).length)

  onMounted(() => {
    void fetchFiles()
  })

  return {
    isLoading,
    isPurging,
    files,
    orphanCount,
    fetchFiles,
    deleteFile,
    purgeOrphans,
  }
}
