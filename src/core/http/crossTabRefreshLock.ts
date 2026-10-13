/**
 * 跨分頁換證互斥（S6）。
 *
 * 同一個瀏覽器的所有分頁共用同一組 Cookie，但 request.ts 的 `isRefreshing`／`requestsQueue` 只在單一分頁的
 * 記憶體內有效。access token 到期時，多個分頁（或分頁加背景輪詢）各自送出 `/v1/auth/refresh`，後端
 * 以 SET NX 讓每個 refresh JTI 只能用一次：先到的成功，後到的收到 401 AUTH_FAILED，前端會把它當成
 * session 真的失效並登出——連同先到分頁剛換得的新 Cookie 一起撤銷，兩個分頁都被登出。
 *
 * 做法：用 Web Locks API（`navigator.locks`）讓所有分頁的換證排隊；拿到鎖後先看「最近是不是已經有別的分頁
 * 換證成功」（時間戳存在 localStorage），是的話就不再換證，直接重送原請求——新 Cookie 已經共用了。
 *
 * 不支援 Web Locks（或無法存取 localStorage）時退回原本的單分頁行為，不會讓換證完全不能用。
 */

const LOCK_NAME = 'fatkai-auth-refresh'
const LAST_REFRESH_KEY = 'william-last-token-refresh-at'
/**
 * 「最近」的界線：拿到鎖時，若 10 秒內有別的分頁換證成功，就視為這次的 401 是因為請求帶著舊 Cookie 送出，
 * 新 Cookie 已就緒。access token 的有效期遠長於此，不會把「真的又過期了」誤判成剛換過。
 */
const RECENT_REFRESH_WINDOW_MS = 10_000

export function markTokenRefreshed(now: number = Date.now()): void {
  try {
    localStorage.setItem(LAST_REFRESH_KEY, String(now))
  } catch (error) {
    // 隱私模式或儲存空間被封鎖：只是少了跨分頁的提示，換證本身不受影響
    console.warn('[crossTabRefreshLock] 無法記錄換證時間', error)
  }
}

export function wasTokenRefreshedRecently(now: number = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(LAST_REFRESH_KEY)
    if (raw === null) return false
    const refreshedAt = Number(raw)
    return (
      Number.isFinite(refreshedAt) &&
      now - refreshedAt >= 0 &&
      now - refreshedAt < RECENT_REFRESH_WINDOW_MS
    )
  } catch (error) {
    console.warn('[crossTabRefreshLock] 無法讀取換證時間', error)
    return false
  }
}

/** 在跨分頁互斥鎖內執行換證；沒有 Web Locks 時直接執行。 */
export function runWithCrossTabRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks) return task()
  // request() 以回呼的回傳值解析；回呼回傳 Promise 時會被攤平，型別宣告沒有反映這點，這裡收斂回 Promise<T>
  return locks.request(LOCK_NAME, { mode: 'exclusive' }, task) as unknown as Promise<T>
}
