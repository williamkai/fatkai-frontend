/**
 * App 層級掛一次即可涵蓋全站：啟動時與連線恢復時觸發一次跨模組同步檢查
 * （見 syncOrchestrator.ts），不需要每個模組頁面各自重複掛。
 */
import { onMounted, watch } from 'vue'
import { useOnlineStatus } from './useOnlineStatus'
import { checkAndSyncAllModules } from './syncOrchestrator'

export function useAppBootstrapSync(): void {
  const { isOnline } = useOnlineStatus()

  const runCheck = (): void => {
    void checkAndSyncAllModules().catch((error) => {
      console.warn('[bootstrapSync] 同步檢查失敗，稍後可透過各模組頁面手動同步', error)
    })
  }

  onMounted(runCheck)
  watch(isOnline, (online) => {
    if (online) runCheck()
  })
}
