const GUEST_PATH = '/date-invites/guest'
const HASH_KEY = 'tk'
const STORAGE_KEY = 'date-invite:guest-token'

/** 訪客分享連結：token 放在 fragment（不會送到伺服器，也不進 access log）。 */
export function buildGuestLink(origin: string, token: string): string {
  return `${origin}${GUEST_PATH}#${HASH_KEY}=${encodeURIComponent(token)}`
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
    // sessionStorage 不可用時只是重新整理後需重開連結，不影響本次瀏覽
  }
}

/**
 * 讀取 URL fragment 的 `#tk=<token>`，讀完立即用 replaceState 清掉，避免 token 留在網址列／歷史紀錄。
 * 清掉後同分頁重新整理仍需 token，因此暫存在 sessionStorage（僅限該分頁）。
 */
export function consumeGuestToken(): string | null {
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
