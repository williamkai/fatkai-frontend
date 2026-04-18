/**
 * 登入狀態 Pinia store：Token、使用者資訊、模組權限查詢；供導覽列與路由守衛讀取。
 */
import { ROLE_NAME_MAP } from '@/core/constants'
import { SystemModuleCode, UserRole } from '@/core/types'

import type { RefreshPayload, TokenPayload, UserInfo } from '@/features/auth/types'

export const useAuthStore = defineStore(
  'auth',
  () => {
    const token = ref<string>('')
    const refreshToken = ref<string>('')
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
      token.value = payload.access_token
      refreshToken.value = payload.refresh_token
      user.value = payload.user
    }

    const refreshSuccess = (payload: RefreshPayload) => {
      token.value = payload.access_token
      refreshToken.value = payload.refresh_token
    }

    const logout = () => {
      token.value = ''
      refreshToken.value = ''
      user.value = null
    }

    /** 將後端當下身分／模組併入 session（例如 GET /v1/users/me 成功後），不中斷登入狀態 */
    const mergeSessionUser = (partial: Partial<UserInfo>) => {
      if (!user.value) return
      user.value = { ...user.value, ...partial }
    }

    return {
      token,
      refreshToken,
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
