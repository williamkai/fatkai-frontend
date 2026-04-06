import { ROLE_NAME_MAP } from '@/core/constants'
import { SystemModuleCode, UserRole } from '@/core/types'

import type { RefreshPayload, TokenPayload, UserInfo } from '@/features/auth/types'

export const useAuthStore = defineStore(
  'auth',
  () => {
    const token = ref<string>('')
    const refreshToken = ref<string>('')
    const user = ref<UserInfo | null>(null)

    const isLoggedIn = computed(() => !!token.value)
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

    const hasModule = computed(() => {
      return (moduleCode: SystemModuleCode): boolean => {
        if (!user.value) return false

        if (isAdmin.value) return true

        return user.value.active_modules?.includes(moduleCode) ?? false
      }
    })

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
      logout,
    }
  },
  {
    persist: {
      key: 'william-auth-store',
      storage: localStorage,
      pick: ['token', 'refreshToken', 'user'],
    },
  },
)
