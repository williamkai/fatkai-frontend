import { ref, type Ref } from 'vue'

import { checkAndSyncAllModules } from '@/offline/sync/syncOrchestrator'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

export interface UseGlobalSyncReturn {
  isSyncing: Ref<boolean>
  syncNow: () => Promise<void>
}

/** 全域「立即同步」：呼叫 checkAndSyncAllModules()（先推再拉、有 inFlightCheck 防重入），
 *  依結果物件提示；連不上伺服器不得誤報成功（M-008）。 */
export function useGlobalSync(): UseGlobalSyncReturn {
  const isSyncing = ref(false)

  const syncNow = async (): Promise<void> => {
    if (isSyncing.value) return
    isSyncing.value = true
    try {
      const result = await checkAndSyncAllModules()
      if (result.status === 'unreachable') {
        ElMessage.error('連不上伺服器，稍後會自動重試同步')
      } else if (result.status === 'skipped') {
        ElMessage.info('目前無需同步')
      } else if (result.undelivered > 0) {
        ElMessage.warning(
          `有 ${result.undelivered} 筆異動未能送達伺服器，已保留在本機，稍後可再試一次`,
        )
      } else if (result.failedModules.length > 0) {
        ElMessage.warning('部分模組同步失敗，稍後可再試一次')
      } else {
        ElMessage.success('同步完成')
      }
    } catch (error) {
      showComposableApiErrorToast(error, '同步失敗，請稍後再試')
    } finally {
      isSyncing.value = false
    }
  }

  return { isSyncing, syncNow }
}
