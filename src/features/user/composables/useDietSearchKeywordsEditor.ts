import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import {
  DEFAULT_DIET_SEARCH_KEYWORDS,
  DIET_SEARCH_KEYWORD_MAX,
  DIET_SEARCH_KEYWORD_MAX_LEN,
} from '../constants/dietSearchKeywords'

import { userAPI } from '../api'
import { appendPreferenceEntry, applyPreferencesResponse } from './preferenceEditorHelpers'
import { normalizeDietSearchKeywords, preferencesState } from './userPreferencesSession'
import { useUserPreferences } from './useUserPreferences'

export interface UseDietSearchKeywordsEditorReturn {
  editableKeywords: Ref<string[]>
  isSaving: Ref<boolean>
  /** 偏好載入失敗：停用儲存，避免以空偏好覆蓋既有設定 */
  loadFailed: Ref<boolean>
  ensureLoaded: () => Promise<void>
  loadEditableFromState: () => void
  addEditableKeyword: (keywords: string[], raw: string) => string[] | null
  saveDietSearchKeywords: (keywords: string[]) => Promise<boolean>
  clearDietSearchKeywords: () => Promise<boolean>
}

export function useDietSearchKeywordsEditor(): UseDietSearchKeywordsEditorReturn {
  const { ensureLoaded, loadFailed } = useUserPreferences()
  const isSaving = ref(false)
  const editableKeywords = ref<string[]>([])

  const loadEditableFromState = (): void => {
    const custom = preferencesState.value?.diet_log?.search_keywords?.filter((k) => k.trim()) ?? []
    editableKeywords.value = custom.length > 0 ? [...custom] : [...DEFAULT_DIET_SEARCH_KEYWORDS]
  }

  const addEditableKeyword = (keywords: string[], raw: string): string[] | null =>
    appendPreferenceEntry(keywords, raw, {
      maxLength: DIET_SEARCH_KEYWORD_MAX_LEN,
      maxItems: DIET_SEARCH_KEYWORD_MAX,
      label: '關鍵字',
      listLabel: '搜尋捷徑',
    })

  const saveDietSearchKeywords = async (keywords: string[]): Promise<boolean> => {
    if (isSaving.value || loadFailed.value) return false
    const normalized = normalizeDietSearchKeywords(keywords)
    if (normalized.length === 0) {
      ElMessage.warning('請至少保留一個搜尋捷徑，或使用恢復預設')
      return false
    }
    isSaving.value = true
    try {
      const res = await userAPI.updateMe({
        preferences: { diet_log: { search_keywords: normalized } },
      })
      if (res.result && res.data) {
        await applyPreferencesResponse(res.data)
        editableKeywords.value = [...normalized]
        ElMessage.success('搜尋捷徑已儲存')
        return true
      }
      ElMessage.error(res.message || '儲存搜尋捷徑失敗')
      return false
    } catch (error) {
      showComposableApiErrorToast(error, '儲存搜尋捷徑失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const clearDietSearchKeywords = async (): Promise<boolean> => {
    if (isSaving.value || loadFailed.value) return false
    isSaving.value = true
    try {
      const res = await userAPI.updateMe({
        preferences: { diet_log: { search_keywords: [] } },
      })
      if (res.result && res.data) {
        await applyPreferencesResponse(res.data)
        editableKeywords.value = [...DEFAULT_DIET_SEARCH_KEYWORDS]
        ElMessage.success('已恢復預設搜尋捷徑')
        return true
      }
      ElMessage.error(res.message || '恢復預設失敗')
      return false
    } catch (error) {
      showComposableApiErrorToast(error, '恢復預設失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  return {
    editableKeywords,
    isSaving,
    loadFailed,
    ensureLoaded,
    loadEditableFromState,
    addEditableKeyword,
    saveDietSearchKeywords,
    clearDietSearchKeywords,
  }
}
