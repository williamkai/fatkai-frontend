import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { userAPI } from '../api'
import type { FoodRecommendationPreferences } from '../types'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'
import {
  clearPreferencesSession,
  hasPreferencesSession,
  preferencesState,
  resolveDietSearchKeywords,
  resolveFoodRecommendation,
  resolveNoteTagShortcuts,
  syncFromUserDetail,
  tryLoadPreferencesFromCache,
} from './userPreferencesSession'

export interface UseUserPreferencesReturn {
  dietSearchKeywords: ComputedRef<string[]>
  noteTagShortcuts: ComputedRef<string[]>
  foodRecommendation: ComputedRef<FoodRecommendationPreferences | null>
  isLoading: Ref<boolean>
  /** 最近一次偏好載入失敗；此時記憶體內是空偏好，呼叫端不應存檔以免覆蓋伺服器上的既有偏好 */
  loadFailed: Ref<boolean>
  ensureLoaded: () => Promise<void>
}

export function useUserPreferences(): UseUserPreferencesReturn {
  const isLoading = ref(false)
  const loadFailed = ref(false)

  const dietSearchKeywords = computed(() => resolveDietSearchKeywords(preferencesState.value))
  const noteTagShortcuts = computed(() => resolveNoteTagShortcuts(preferencesState.value))

  const foodRecommendation = computed(() => resolveFoodRecommendation(preferencesState.value))

  const ensureLoaded = async (): Promise<void> => {
    const authStore = useAuthStore()
    if (!authStore.isLoggedIn) {
      clearPreferencesSession()
      loadFailed.value = false
      return
    }
    const currentUserUuid = authStore.user?.user_uuid
    if (hasPreferencesSession(currentUserUuid) || tryLoadPreferencesFromCache(currentUserUuid)) {
      loadFailed.value = false
      return
    }

    isLoading.value = true
    loadFailed.value = false
    try {
      const res = await userAPI.getMe()
      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        syncFromUserDetail(res.data)
      } else {
        loadFailed.value = true
      }
    } catch (error) {
      loadFailed.value = true
      showComposableApiErrorToast(error, '載入偏好設定失敗')
    } finally {
      isLoading.value = false
    }
  }

  return {
    dietSearchKeywords,
    noteTagShortcuts,
    foodRecommendation,
    isLoading,
    loadFailed,
    ensureLoaded,
  }
}
