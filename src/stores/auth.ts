/**
 * 登入狀態 Pinia store：使用者資訊、模組權限查詢；供導覽列與路由守衛讀取。
 * 憑證僅存 HttpOnly Cookie，Pinia 不持有 access／refresh 字串。
 */
import { ROLE_NAME_MAP } from '@/config/modules'
import { SystemModuleCode, UserRole } from '@/core/types'
import { clearJoinToken } from '@/core/utils/joinToken'
import { clearModulesCache } from '@/features/user/composables/userModulesSession'
import { clearPreferencesSession } from '@/features/user/composables/userPreferencesSession'

import type { TokenPayload, UserInfo } from '@/features/auth/types'

export const useAuthStore = defineStore(
  'auth',
  () => {
    const user = ref<UserInfo | null>(null)

    const isLoggedIn = computed(() => !!user.value)
    const isAdmin = computed(() => user.value?.role_name === UserRole.ADMIN)
    const displayName = computed(() => {
      if (!user.value) return '未登入'
      return user.value.nickname || user.value.username || '使用者'
    })
    const avatarText = computed(() => {
      return displayName.value.charAt(0).toUpperCase()
    })
    const roleName = computed(() => {
      if (!user.value || user.value.role_name === undefined) return '遊客'
      const role = user.value.role_name as UserRole
      return ROLE_NAME_MAP[role] ?? '未知身份'
    })

    /**
     * 是否擁有模組（路由守衛與導覽列共用）。
     * 使用一般函式而非 computed 回傳函式，避免在 router.beforeEach 傳遞時 unwrap 行為不一致。
     * 比對時正規化大小寫，避免後端回傳與 SystemModuleCode 字面值不一致。
     */
    const normalizeModuleCode = (code: string): string => code.trim().toUpperCase()

    const hasModule = (moduleCode: SystemModuleCode): boolean => {
      if (!user.value) return false

      if (user.value.role_name === UserRole.ADMIN) return true

      const want = normalizeModuleCode(String(moduleCode))
      return (user.value.active_modules ?? []).some((m) => normalizeModuleCode(String(m)) === want)
    }

    const loginSuccess = (payload: TokenPayload) => {
      user.value = payload.user
    }

    /** 換證後 Cookie 已由 Set-Cookie 更新；以後端回傳的 user 覆寫 session，不保存 JWT。 */
    const refreshSuccess = (sessionUser: UserInfo) => {
      user.value = sessionUser
    }

    const logout = (): void => {
      const previousUserUuid = user.value?.user_uuid
      user.value = null
      if (previousUserUuid) clearModulesCache(previousUserUuid)
      clearPreferencesSession(previousUserUuid)
      // 未處理的教練邀請 token 屬於上一個登入狀態，登出後不再帶到下一次登入
      clearJoinToken()
    }

    /** 將後端當下身分／模組併入 session（例如 GET /v1/users/me 成功後），不中斷登入狀態 */
    const mergeSessionUser = (partial: Partial<UserInfo>) => {
      if (!user.value) return
      user.value = { ...user.value, ...partial }
    }

    return {
      user,
      isLoggedIn,
      isAdmin,
      roleName,
      hasModule,
      displayName,
      avatarText,
      loginSuccess,
      refreshSuccess,
      mergeSessionUser,
      logout,
    }
  },
  {
    persist: {
      key: 'william-auth-store',
      storage: localStorage,
      pick: ['user'],
    },
  },
)
