import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { adminUserAPI } from '../api'
import { BULK_GRANT_MODULE_MAX_USERS } from '../types'
import type { AdminUserItem } from '../types'

export interface UseAdminUserSearchReturn {
  userOptions: Ref<AdminUserItem[]>
  isSearchingUsers: Ref<boolean>
  isSelectingAll: Ref<boolean>
  searchUsers: (keyword: string) => Promise<void>
  selectAllUsers: () => Promise<AdminUserItem[]>
}

/** 供批量授權模組對話框（GrantModuleToUsersDialog.vue）使用的使用者搜尋／全選，
 *  獨立於 useAdminUser.ts（後者掛載時會自動抓整份使用者列表＋角色清單，不適合對話框按需搜尋）。 */
export function useAdminUserSearch(): UseAdminUserSearchReturn {
  const userOptions = ref<AdminUserItem[]>([])
  const isSearchingUsers = ref(false)
  const isSelectingAll = ref(false)

  const searchUsers = async (keyword: string): Promise<void> => {
    isSearchingUsers.value = true
    try {
      const res = await adminUserAPI.list({ keyword, per_page: 20 })
      if (res.result) {
        userOptions.value = res.data.items
      } else {
        userOptions.value = []
        ElMessage.error(res.message || '搜尋使用者失敗')
      }
    } catch (error) {
      userOptions.value = []
      showComposableApiErrorToast(error, '搜尋使用者失敗')
    } finally {
      isSearchingUsers.value = false
    }
  }

  const selectAllUsers = async (): Promise<AdminUserItem[]> => {
    isSelectingAll.value = true
    try {
      const res = await adminUserAPI.list({ per_page: BULK_GRANT_MODULE_MAX_USERS })
      if (!res.result) {
        ElMessage.error(res.message || '載入使用者清單失敗')
        return []
      }
      userOptions.value = res.data.items
      if (res.data.total > BULK_GRANT_MODULE_MAX_USERS) {
        ElMessage.warning(
          `目前使用者數超過單次上限 ${BULK_GRANT_MODULE_MAX_USERS} 位，僅選取前 ${BULK_GRANT_MODULE_MAX_USERS} 位`,
        )
      }
      return res.data.items
    } catch (error) {
      showComposableApiErrorToast(error, '載入使用者清單失敗')
      return []
    } finally {
      isSelectingAll.value = false
    }
  }

  return { userOptions, isSearchingUsers, isSelectingAll, searchUsers, selectAllUsers }
}
