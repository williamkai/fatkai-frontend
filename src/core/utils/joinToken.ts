export const COACHING_JOIN_PATH = '/coaching/join'
const HASH_KEY = 'tk'
const STORAGE_KEY = 'coaching:join-token'

/** 邀請分享連結：token 放在 fragment（不會送到伺服器，也不進 access log）。 */
export function buildJoinLink(origin: string, token: string): string {
  return `${origin}${COACHING_JOIN_PATH}#${HASH_KEY}=${encodeURIComponent(token)}`
}

function readStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) || null
  } catch {
    return null
  }
}

function storeToken(token: string): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, token)
  } catch {
    // sessionStorage 不可用時，登入往返或重新整理後需重開邀請連結，不影響本次瀏覽
  }
}

/**
 * 讀取 URL fragment 的 `#tk=<token>`，讀完立即用 replaceState 清掉，避免 token 留在網址列／歷史紀錄。
 * 暫存在 sessionStorage（僅限該分頁），讓「先登入再回來接受邀請」與重新整理都不必重開連結。
 */
export function consumeJoinToken(): string | null {
  const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, '')).get(HASH_KEY)
  if (fromHash) {
    storeToken(fromHash)
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search,
    )
    return fromHash
  }
  return readStoredToken()
}

/** 是否有等待處理的邀請 token（登入成功後據此導回邀請頁） */
export function hasPendingJoinToken(): boolean {
  return readStoredToken() !== null
}

/** 邀請已接受或確認無效後清掉暫存，避免之後重複預覽同一個 token */
export function clearJoinToken(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 無法清除時，下次進邀請頁預覽會回「邀請連結無效」，不影響資料
  }
}
