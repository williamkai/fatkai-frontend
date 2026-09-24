import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { userAPI } from '../api'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'
import {
  clearPreferencesSession,
  hasPreferencesSession,
  preferencesState,
  resolveDietSearchKeywords,
  resolveNoteTagShortcuts,
  syncFromUserDetail,
  tryLoadPreferencesFromCache,
} from './userPreferencesSession'

export interface UseUserPreferencesReturn {
  dietSearchKeywords: ComputedRef<string[]>
  noteTagShortcuts: ComputedRef<string[]>
  isLoading: Ref<boolean>
  ensureLoaded: () => Promise<void>
}

export function useUserPreferences(): UseUserPreferencesReturn {
  const isLoading = ref(false)

  const dietSearchKeywords = computed(() => resolveDietSearchKeywords(preferencesState.value))
  const noteTagShortcuts = computed(() => resolveNoteTagShortcuts(preferencesState.value))

  const ensureLoaded = async (): Promise<void> => {
    const authStore = useAuthStore()
    if (!authStore.isLoggedIn) {
      clearPreferencesSession()
      return
    }
    const currentUserUuid = authStore.user?.user_uuid
    if (hasPreferencesSession(currentUserUuid)) return
    if (tryLoadPreferencesFromCache(currentUserUuid)) return

    isLoading.value = true
    try {
      const res = await userAPI.getMe()
      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        syncFromUserDetail(res.data)
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入偏好設定失敗')
    } finally {
      isLoading.value = false
    }
  }

  return {
    dietSearchKeywords,
    noteTagShortcuts,
    isLoading,
    ensureLoaded,
  }
}
