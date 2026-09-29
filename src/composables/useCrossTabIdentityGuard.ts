/**
 * 跨分頁身分防護（H-001 最小防護）：Cookie 與本機資料庫（IndexedDB）是整個瀏覽器共用的，
 * 但各分頁的 Pinia 狀態各自獨立。分頁 B 登入／登出／換帳號後，分頁 A 若仍停在舊畫面，
 * 之後的請求會帶著新身分的 Cookie，本機鏡像也可能已被換成另一位使用者的資料。
 * 偵測到 auth store 的持久化內容（localStorage）被別的分頁改成不同使用者（或登出）時，
 * 本分頁重新載入，讓路由守衛依最新身分重新導向。
 *
 * 不處理：換身分當下 A 分頁正在進行中的同步（見 docs/planning/offline-sync-deep-refactor.md）。
 */
const AUTH_STORAGE_KEY = 'william-auth-store'

function readUserUuid(raw: string | null): string | null | undefined {
  if (raw === null) return undefined // 被移除：交由登出處理，視為無法判斷
  try {
    const parsed = JSON.parse(raw) as { user?: { user_uuid?: string } | null }
    return parsed.user?.user_uuid ?? null
  } catch {
    return undefined
  }
}

export function useCrossTabIdentityGuard(
  reload: () => void = () => window.location.reload(),
): void {
  const authStore = useAuthStore()

  const onStorage = (event: StorageEvent): void => {
    if (event.key !== AUTH_STORAGE_KEY) return
    const currentUuid = authStore.user?.user_uuid
    if (!currentUuid) return
    const nextUuid = readUserUuid(event.newValue)
    if (nextUuid === undefined) return
    if (nextUuid !== currentUuid) reload()
  }

  window.addEventListener('storage', onStorage)
  onUnmounted(() => {
    window.removeEventListener('storage', onStorage)
  })
}
