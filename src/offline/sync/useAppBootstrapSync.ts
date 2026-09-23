/**
 * App 層級掛一次即可涵蓋全站：啟動時、連線恢復時、以及登入狀態由否轉是時觸發一次跨模組同步檢查
 * （見 syncOrchestrator.ts），不需要每個模組頁面各自重複掛。
 *
 * 登入轉換這個時機點是必要的：App.vue 在整個 SPA 存活期間只掛載一次，若掛載當下還沒登入，
 * onMounted 那次檢查會因為 checkAndSyncAllModules() 內部的 isLoggedIn 判斷直接跳過；純 SPA
 * 導頁（router.push）完成登入不會讓 App.vue 重新掛載，若不另外 watch isLoggedIn，
 * 使用者在本次 App 存活期間登入後就不會再自動觸發同步，只能等重新整理或斷線恢復。
 */
import { onMounted, onUnmounted, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { checkAndSyncAllModules } from '@/offline/sync/syncOrchestrator'

/** 網路正常但伺服器連不上（見 stores/serverAvailability.ts）時的背景重試間隔；打得通的那一刻
 *  syncOrchestrator.ts::checkAndSyncAllModules() 會自己呼叫 markServerAvailable()，讓下面的
 *  watch 停掉這個計時器，不用等 App 重新整理或使用者手動按「立即同步」。 */
export const SERVER_RECOVERY_RETRY_INTERVAL_MS = 600000

export function useAppBootstrapSync(): void {
  const { isOnline } = useOnlineStatus()
  const authStore = useAuthStore()
  const serverAvailabilityStore = useServerAvailabilityStore()

  const runCheck = (): void => {
    void checkAndSyncAllModules().catch((error) => {
      console.warn('[bootstrapSync] 同步檢查失敗，稍後可透過各模組頁面手動同步', error)
    })
  }

  onMounted(runCheck)
  watch(isOnline, (online) => {
    if (online) runCheck()
  })
  watch(
    () => authStore.isLoggedIn,
    (loggedIn, wasLoggedIn) => {
      if (loggedIn && !wasLoggedIn) runCheck()
    },
  )

  let recoveryTimer: ReturnType<typeof setInterval> | null = null
  watch(
    () => serverAvailabilityStore.isServerAvailable,
    (available) => {
      if (available) {
        if (recoveryTimer) {
          clearInterval(recoveryTimer)
          recoveryTimer = null
        }
        return
      }
      if (recoveryTimer) return
      recoveryTimer = setInterval(runCheck, SERVER_RECOVERY_RETRY_INTERVAL_MS)
    },
  )
  onUnmounted(() => {
    if (recoveryTimer) clearInterval(recoveryTimer)
  })
}
