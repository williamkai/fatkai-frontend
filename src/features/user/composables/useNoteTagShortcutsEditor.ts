import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { NOTE_TAG_SHORTCUT_MAX, NOTE_TAG_SHORTCUT_MAX_LEN } from '../constants/noteTagShortcuts'

import { userAPI } from '../api'
import { appendPreferenceEntry, applyPreferencesResponse } from './preferenceEditorHelpers'
import { normalizeNoteTagShortcuts, preferencesState } from './userPreferencesSession'
import { useUserPreferences } from './useUserPreferences'

export interface UseNoteTagShortcutsEditorReturn {
  editableTags: Ref<string[]>
  isSaving: Ref<boolean>
  /** 偏好載入失敗：停用儲存，避免以空偏好覆蓋既有設定 */
  loadFailed: Ref<boolean>
  ensureLoaded: () => Promise<void>
  loadEditableFromState: () => void
  addEditableTag: (tags: string[], raw: string) => string[] | null
  saveNoteTagShortcuts: (tags: string[]) => Promise<boolean>
}

export function useNoteTagShortcutsEditor(): UseNoteTagShortcutsEditorReturn {
  const { ensureLoaded, loadFailed } = useUserPreferences()
  const isSaving = ref(false)
  const editableTags = ref<string[]>([])

  const loadEditableFromState = (): void => {
    editableTags.value = preferencesState.value?.note?.tag_shortcuts?.filter((t) => t.trim()) ?? []
  }

  const addEditableTag = (tags: string[], raw: string): string[] | null =>
    appendPreferenceEntry(tags, raw, {
      maxLength: NOTE_TAG_SHORTCUT_MAX_LEN,
      maxItems: NOTE_TAG_SHORTCUT_MAX,
      label: '標籤',
      listLabel: '標籤快篩',
    })

  const saveNoteTagShortcuts = async (tags: string[]): Promise<boolean> => {
    if (isSaving.value || loadFailed.value) return false
    const normalized = normalizeNoteTagShortcuts(tags)
    isSaving.value = true
    try {
      const res = await userAPI.updateMe({
        preferences: { note: { tag_shortcuts: normalized } },
      })
      if (res.result && res.data) {
        await applyPreferencesResponse(res.data)
        editableTags.value = [...normalized]
        ElMessage.success('標籤快篩已儲存')
        return true
      }
      ElMessage.error(res.message || '儲存標籤快篩失敗')
      return false
    } catch (error) {
      showComposableApiErrorToast(error, '儲存標籤快篩失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  return {
    editableTags,
    isSaving,
    loadFailed,
    ensureLoaded,
    loadEditableFromState,
    addEditableTag,
    saveNoteTagShortcuts,
  }
}
