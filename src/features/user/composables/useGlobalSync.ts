import { ref, type Ref } from 'vue'

import { checkAndSyncAllModules, type CheckAndSyncOptions } from '@/offline/sync/syncOrchestrator'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

export interface UseGlobalSyncReturn {
  isSyncing: Ref<boolean>
  syncNow: (options?: CheckAndSyncOptions) => Promise<void>
}

/** 全域「立即同步」：呼叫 checkAndSyncAllModules()（先推再拉、有 inFlightCheck 防重入），
 *  依結果物件提示；連不上伺服器不得誤報成功（M-008）。 */
export function useGlobalSync(): UseGlobalSyncReturn {
  const isSyncing = ref(false)
  // 帶 rerunIfBusy 的呼叫可與進行中的呼叫並存，用計數維持 isSyncing 語意
  let activeRuns = 0

  const syncNow = async (options: CheckAndSyncOptions = {}): Promise<void> => {
    if (isSyncing.value && !options.rerunIfBusy) return
    activeRuns += 1
    isSyncing.value = true
    try {
      const result = await checkAndSyncAllModules(options)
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
      activeRuns -= 1
      isSyncing.value = activeRuns > 0
    }
  }

  return { isSyncing, syncNow }
}
