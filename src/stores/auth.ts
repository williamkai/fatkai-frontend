// src/stores/auth.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ROLE_NAME_MAP } from '@/utils/constants'
import { UserRole } from '@/utils/types'
// 這裡引用等一下要建立的 API 型別
import type { UserInfo, LoginPayload, RefreshPayload } from '@/api/auth'

export const useAuthStore = defineStore(
  'auth',
  () => {
    // State
    const token = ref<string>('')
    const refreshToken = ref<string>('')
    const user = ref<UserInfo | null>(null)

    // Getters
    const isLoggedIn = computed(() => !!token.value)
    const isAdmin = computed(() => user.value?.role_id === UserRole.ADMIN)

    const roleName = computed(() => {
      if (!user.value || user.value.role_id === undefined) return '遊客'
      const role = user.value.role_id as UserRole
      return ROLE_NAME_MAP[role] ?? '未知身份'
    })

    // Actions
    const loginSuccess = (payload: LoginPayload) => {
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
      loginSuccess,
      refreshSuccess,
      logout,
    }
  },
  {
    // 使用 pick 語法持久化
    persist: {
      key: 'william-auth-store',
      storage: localStorage,
      pick: ['token', 'refreshToken', 'user'],
    },
  },
)
