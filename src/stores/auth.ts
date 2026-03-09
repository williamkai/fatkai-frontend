// src/stores/auth.ts
import { ROLE_NAME_MAP } from '@/core/constants'
import { SystemModuleCode, UserRole } from '@/core/types'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
// 這裡引用等一下要建立的 API 型別
import type { RefreshPayload, TokenPayload, UserInfo } from '@/features/auth'

export const useAuthStore = defineStore(
  'auth',
  () => {
    // State
    const token = ref<string>('')
    const refreshToken = ref<string>('')
    const user = ref<UserInfo | null>(null)

    // Getters
    const isLoggedIn = computed(() => !!token.value)
    const isAdmin = computed(() => user.value?.role_name === UserRole.ADMIN)

    const roleName = computed(() => {
      if (!user.value || user.value.role_name === undefined) return '遊客'
      const role = user.value.role_name as UserRole
      return ROLE_NAME_MAP[role] ?? '未知身份'
    })

    const hasModule = computed(() => {
      return (moduleCode: SystemModuleCode): boolean => {
        // 如果沒登入，絕對沒權限
        if (!user.value) return false

        // 如果是管理員，無條件擁有所有模組權限
        if (isAdmin.value) return true

        // 否則檢查 active_modules 陣列裡是否包含該代碼
        return user.value.active_modules?.includes(moduleCode) ?? false
      }
    })

    // Actions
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
