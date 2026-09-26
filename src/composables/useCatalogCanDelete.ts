import type { ComputedRef } from 'vue'

/**
 * 目錄型卡片／列表（食物庫、動作庫）的刪除按鈕顯示判斷：離線模式由外層算好的 `localDeletable`
 * 優先（本機草稿能不能直接刪）；未傳（undefined）時走線上規則，管理員或建立者本人才能刪。
 */
export function useCatalogCanDelete(
  localDeletable: () => boolean | undefined,
  creatorId: () => number | null | undefined,
): ComputedRef<boolean> {
  const authStore = useAuthStore()
  return computed(() => {
    const local = localDeletable()
    if (local !== undefined) return local
    if (authStore.isAdmin) return true
    const myId = authStore.user?.id
    const ownerId = creatorId()
    return myId != null && ownerId != null && ownerId === myId
  })
}
