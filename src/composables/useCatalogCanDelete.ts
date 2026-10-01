import type { ComputedRef } from 'vue'

/**
 * 目錄型卡片／列表（食物庫、動作庫）的刪除按鈕顯示判斷：離線模式由外層算好的 `localDeletable`
 * 優先（本機草稿能不能直接刪）；未傳（undefined）時走線上規則：建立者本人，或管理員（僅限公開 root，對齊後端）才能刪。
 */
export function useCatalogCanDelete(
  localDeletable: () => boolean | undefined,
  creatorId: () => number | null | undefined,
  /** 這筆是否為公開 root（is_public 且沒有 parent）；後端只允許管理員刪除公開 root。
   *  未提供時維持舊行為（管理員一律顯示）。 */
  isPublicRoot?: () => boolean,
): ComputedRef<boolean> {
  const authStore = useAuthStore()
  return computed(() => {
    const local = localDeletable()
    if (local !== undefined) return local
    const myId = authStore.user?.id
    const ownerId = creatorId()
    if (myId != null && ownerId != null && ownerId === myId) return true
    return authStore.isAdmin && (isPublicRoot?.() ?? true)
  })
}
