/**
 * 聊天室 Web Push 訂閱開關：向瀏覽器 PushManager 訂閱、把訂閱資訊送給後端保存，
 * 讓使用者在沒開著頁面／App 時也能收到新訊息推播。長連線由瀏覽器／作業系統的推播服務
 * 自行維護，這裡只負責「申請」與「取消申請」，不需要也不應該自己開 WebSocket。
 */
import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { pushSubscriptionAPI } from '../api'
import type { PushSubscriptionCreate } from '../types'

export interface UsePushNotificationsReturn {
  isSupported: Ref<boolean>
  isSubscribed: Ref<boolean>
  isLoading: Ref<boolean>
  permission: Ref<NotificationPermission>
  enable: () => Promise<void>
  disable: (options?: { showFeedback?: boolean }) => Promise<boolean>
}

/** VAPID 公鑰是 URL-safe base64，瀏覽器 `applicationServerKey` 需要原始 bytes */
function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function reportUnexpectedError(error: unknown, fallbackMessage: string): void {
  const shown = showComposableApiErrorToast(error, fallbackMessage)
  if (!shown) {
    ElMessage.error(error instanceof Error ? error.message : fallbackMessage)
  }
}

/** 對齊後端 PUSH_SUBSCRIPTION_USER_AGENT_MAX_LENGTH（fatkai-api notification/constants.py），
 *  超過會被 schema 驗證以 422 擋下；user_agent 只是辨識裝置用的附註，截斷不影響推播 */
const PUSH_USER_AGENT_MAX_LENGTH = 255

export function usePushNotifications(
  options: { refreshOnMount?: boolean } = {},
): UsePushNotificationsReturn {
  const isSupported = ref(
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  )
  const isSubscribed = ref(false)
  const isLoading = ref(false)
  const permission = ref<NotificationPermission>('default')

  // latest-wins：初始查詢是非同步的，使用者可能在它回來前就 enable／disable；
  // 任何直接寫入 isSubscribed 的操作都要讓較早啟動的查詢失效，避免舊讀取覆蓋較新的結果
  let stateGeneration = 0

  const refreshState = async (): Promise<void> => {
    if (!isSupported.value) return
    const generation = ++stateGeneration
    permission.value = Notification.permission
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()
    if (generation !== stateGeneration) return
    isSubscribed.value = subscription !== null
  }

  const setSubscribed = (value: boolean): void => {
    stateGeneration += 1
    isSubscribed.value = value
  }

  const requestBrowserSubscription = async (
    vapidPublicKey: string,
  ): Promise<{ subscription: PushSubscription; payload: PushSubscriptionCreate }> => {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    })
    const json = subscription.toJSON()
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      throw new Error('瀏覽器回傳的訂閱資訊不完整')
    }
    return {
      subscription,
      payload: {
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        user_agent: navigator.userAgent.slice(0, PUSH_USER_AGENT_MAX_LENGTH),
      },
    }
  }

  /** 後端沒存到訂閱時撤回瀏覽器端的訂閱：refreshState 只看瀏覽器有沒有訂閱，留著會讓畫面之後
   *  顯示「已開啟」，但伺服器沒有這筆、永遠收不到推播 */
  const rollbackBrowserSubscription = async (subscription: PushSubscription): Promise<void> => {
    try {
      await subscription.unsubscribe()
    } catch (error) {
      console.warn('[usePushNotifications] 撤回瀏覽器推播訂閱失敗', error)
    }
  }

  const enable = async (): Promise<void> => {
    if (!isSupported.value) {
      ElMessage.warning('此瀏覽器不支援推播通知')
      return
    }
    isLoading.value = true
    try {
      permission.value = await Notification.requestPermission()
      if (permission.value !== 'granted') {
        ElMessage.warning('請允許瀏覽器通知權限才能開啟推播')
        return
      }

      const optionsRes = await pushSubscriptionAPI.getOptions()
      const vapidPublicKey = optionsRes.data?.notification.vapid_public_key
      if (!optionsRes.result || !vapidPublicKey) {
        ElMessage.error('伺服器尚未啟用推播功能')
        return
      }

      const { subscription, payload } = await requestBrowserSubscription(vapidPublicKey)
      let saved = false
      try {
        const res = await pushSubscriptionAPI.subscribe(payload)
        if (!res.result) {
          ElMessage.error(res.message || '訂閱推播失敗')
          return
        }
        saved = true
      } finally {
        if (!saved) await rollbackBrowserSubscription(subscription)
      }
      setSubscribed(true)
      ElMessage.success('已開啟聊天室推播通知')
    } catch (error) {
      reportUnexpectedError(error, '開啟推播通知失敗')
    } finally {
      isLoading.value = false
    }
  }

  const disable = async (options: { showFeedback?: boolean } = {}): Promise<boolean> => {
    const showFeedback = options.showFeedback ?? true
    if (!isSupported.value) {
      setSubscribed(false)
      return true
    }
    isLoading.value = true
    try {
      const registration = await navigator.serviceWorker.getRegistration()
      if (!registration) {
        setSubscribed(false)
        if (showFeedback) {
          ElMessage.warning('找不到 Service Worker 註冊，無法確認推播訂閱已清除')
        }
        return false
      }
      const subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        setSubscribed(false)
        return true
      }
      const endpoint = subscription.endpoint
      await subscription.unsubscribe()
      setSubscribed(false)
      const res = await pushSubscriptionAPI.unsubscribe(endpoint)
      if (!res.result) {
        if (showFeedback) {
          ElMessage.warning(res.message || '取消訂閱時發生問題，但本機已停止接收推播')
        }
        return false
      }
      if (showFeedback) {
        ElMessage.success('已關閉聊天室推播通知')
      }
      return true
    } catch (error) {
      if (showFeedback) reportUnexpectedError(error, '關閉推播通知失敗')
      return false
    } finally {
      isLoading.value = false
    }
  }

  if (options.refreshOnMount !== false)
    onMounted(() => {
      isSupported.value =
        'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
      refreshState().catch((error: unknown) => {
        // 無法取得目前訂閱狀態（例如 service worker 尚未就緒）：維持預設未訂閱，使用者仍可手動操作
        console.warn('[usePushNotifications] 讀取目前推播訂閱狀態失敗', error)
      })
    })

  return { isSupported, isSubscribed, isLoading, permission, enable, disable }
}
