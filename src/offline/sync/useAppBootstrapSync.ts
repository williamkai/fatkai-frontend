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
import { isPwaStandaloneNow } from '@/core/device/useIsPwaStandalone'
import { useOnlineStatus } from '@/core/device/useOnlineStatus'
import { ensurePersistentStorageForLocalData } from '@/offline/storage/ensurePersistentStorageForLocalData'
import { checkAndSyncAllModules, type CheckAndSyncResult } from '@/offline/sync/syncOrchestrator'

/** 網路正常但伺服器連不上（見 stores/serverAvailability.ts）時的背景重試間隔；打得通的那一刻
 *  syncOrchestrator.ts::checkAndSyncAllModules() 會自己呼叫 markServerAvailable()，讓下面的
 *  watch 停掉這個計時器，不用等 App 重新整理或使用者手動按「立即同步」。 */
export const SERVER_RECOVERY_RETRY_INTERVAL_MS = 600000

/** 回前景自動同步的最小間隔（5 分鐘）：避免頻繁切換 App 時每次都打 checkpoint API */
export const FOREGROUND_SYNC_MIN_INTERVAL_MS = 300000

export function useAppBootstrapSync(): void {
  const { isOnline } = useOnlineStatus()
  const authStore = useAuthStore()
  const serverAvailabilityStore = useServerAvailabilityStore()

  const runCheck = (): Promise<CheckAndSyncResult | undefined> =>
    checkAndSyncAllModules().catch((error) => {
      console.warn('[bootstrapSync] 同步檢查失敗，稍後可透過各模組頁面手動同步', error)
      return undefined
    })

  /** 本機有尚未同步的資料時要求持久儲存（S10）；失敗只記錄，不影響同步 */
  const runPersistentStorageCheck = (): void => {
    if (!authStore.isLoggedIn) return
    void ensurePersistentStorageForLocalData().catch((error) => {
      console.warn('[bootstrapSync] 持久儲存檢查失敗', error)
    })
  }

  // 回前景自動同步：僅登入且 PWA standalone；與上次回前景同步至少間隔 FOREGROUND_SYNC_MIN_INTERVAL_MS。
  // 並發由 checkAndSyncAllModules 內部的 inFlightCheck 共用同一個 promise，不會重複執行。
  let lastForegroundSyncAt: number | null = null
  const handleVisibilityChange = (): void => {
    if (document.visibilityState !== 'visible') return
    if (!authStore.isLoggedIn || !isPwaStandaloneNow()) return
    const now = Date.now()
    if (
      lastForegroundSyncAt !== null &&
      now - lastForegroundSyncAt < FOREGROUND_SYNC_MIN_INTERVAL_MS
    )
      return
    lastForegroundSyncAt = now
    void runCheck().then((result) => {
      // 伺服器連不上時不消耗節流額度，下次回前景可立即重試；skipped／ok 照常節流
      if (result?.status === 'unreachable' && lastForegroundSyncAt === now) {
        lastForegroundSyncAt = null
      }
    })
  }
  document.addEventListener('visibilitychange', handleVisibilityChange)

  onMounted(() => {
    void runCheck()
    runPersistentStorageCheck()
  })
  watch(isOnline, (online) => {
    if (online) void runCheck()
  })
  watch(
    () => authStore.isLoggedIn,
    (loggedIn, wasLoggedIn) => {
      if (loggedIn && !wasLoggedIn) {
        void runCheck()
        runPersistentStorageCheck()
      }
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
      recoveryTimer = setInterval(() => void runCheck(), SERVER_RECOVERY_RETRY_INTERVAL_MS)
    },
  )
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    if (recoveryTimer) clearInterval(recoveryTimer)
  })
}
