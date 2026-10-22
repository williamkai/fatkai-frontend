/**
 * 被動登出（憑證過期／被撤銷）時只在瀏覽器端取消這台裝置的 Web Push 訂閱。
 * 此時已無有效憑證，不呼叫後端；伺服器端舊紀錄由推播投遞收到 404／410 時既有機制刪除。
 */

/** 等待瀏覽器取消訂閱的上限（毫秒），逾時就放行導向，避免卡住登出 */
export const BROWSER_PUSH_UNSUBSCRIBE_TIMEOUT_MS = 1500

async function unsubscribeCurrentSubscription(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) return
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return
  await subscription.unsubscribe()
}

/** 永不拋出、最多等待 BROWSER_PUSH_UNSUBSCRIBE_TIMEOUT_MS；失敗只 console.warn */
export async function unsubscribeBrowserPushOnly(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      console.warn('[push] 被動登出取消瀏覽器推播訂閱逾時，繼續導向登入')
      resolve()
    }, BROWSER_PUSH_UNSUBSCRIBE_TIMEOUT_MS)
  })
  const work = unsubscribeCurrentSubscription().catch((error: unknown) => {
    console.warn('[push] 被動登出取消瀏覽器推播訂閱失敗', error)
  })
  try {
    await Promise.race([work, timeout])
  } finally {
    clearTimeout(timer)
  }
}
