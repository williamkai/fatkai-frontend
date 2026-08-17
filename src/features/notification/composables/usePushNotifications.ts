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
  disable: () => Promise<void>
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

export function usePushNotifications(): UsePushNotificationsReturn {
  const isSupported = ref(false)
  const isSubscribed = ref(false)
  const isLoading = ref(false)
  const permission = ref<NotificationPermission>('default')

  const refreshState = async (): Promise<void> => {
    if (!isSupported.value) return
    permission.value = Notification.permission
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()
    isSubscribed.value = subscription !== null
  }

  const requestBrowserSubscription = async (
    vapidPublicKey: string,
  ): Promise<PushSubscriptionCreate> => {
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
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      user_agent: navigator.userAgent,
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

      const payload = await requestBrowserSubscription(vapidPublicKey)
      const res = await pushSubscriptionAPI.subscribe(payload)
      if (!res.result) {
        ElMessage.error(res.message || '訂閱推播失敗')
        return
      }
      isSubscribed.value = true
      ElMessage.success('已開啟聊天室推播通知')
    } catch (error) {
      reportUnexpectedError(error, '開啟推播通知失敗')
    } finally {
      isLoading.value = false
    }
  }

  const disable = async (): Promise<void> => {
    if (!isSupported.value) {
      isSubscribed.value = false
      return
    }
    isLoading.value = true
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        isSubscribed.value = false
        return
      }
      const endpoint = subscription.endpoint
      await subscription.unsubscribe()
      const res = await pushSubscriptionAPI.unsubscribe(endpoint)
      if (!res.result) {
        ElMessage.warning(res.message || '取消訂閱時發生問題，但本機已停止接收推播')
      } else {
        ElMessage.success('已關閉聊天室推播通知')
      }
      isSubscribed.value = false
    } catch (error) {
      reportUnexpectedError(error, '關閉推播通知失敗')
    } finally {
      isLoading.value = false
    }
  }

  onMounted(() => {
    isSupported.value =
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    void refreshState()
  })

  return { isSupported, isSubscribed, isLoading, permission, enable, disable }
}
