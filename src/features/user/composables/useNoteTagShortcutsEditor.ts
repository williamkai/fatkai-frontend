import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { NOTE_TAG_SHORTCUT_MAX, NOTE_TAG_SHORTCUT_MAX_LEN } from '../constants/noteTagShortcuts'

import { userAPI } from '../api'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'
import {
  normalizeNoteTagShortcuts,
  preferencesState,
  syncFromUserDetail,
} from './userPreferencesSession'
import { useUserPreferences } from './useUserPreferences'

export interface UseNoteTagShortcutsEditorReturn {
  editableTags: Ref<string[]>
  isSaving: Ref<boolean>
  ensureLoaded: () => Promise<void>
  loadEditableFromState: () => void
  addEditableTag: (tags: string[], raw: string) => string[] | null
  saveNoteTagShortcuts: (tags: string[]) => Promise<boolean>
}

export function useNoteTagShortcutsEditor(): UseNoteTagShortcutsEditorReturn {
  const { ensureLoaded } = useUserPreferences()
  const isSaving = ref(false)
  const editableTags = ref<string[]>([])

  const loadEditableFromState = (): void => {
    editableTags.value = preferencesState.value?.note?.tag_shortcuts?.filter((t) => t.trim()) ?? []
  }

  const addEditableTag = (tags: string[], raw: string): string[] | null => {
    const tag = raw.trim()
    if (!tag) return null
    if (tag.length > NOTE_TAG_SHORTCUT_MAX_LEN) {
      ElMessage.warning(`標籤不可超過 ${NOTE_TAG_SHORTCUT_MAX_LEN} 字`)
      return null
    }
    if (tags.includes(tag)) {
      ElMessage.warning('此標籤已存在')
      return null
    }
    if (tags.length >= NOTE_TAG_SHORTCUT_MAX) {
      ElMessage.warning(`最多 ${NOTE_TAG_SHORTCUT_MAX} 個標籤快篩`)
      return null
    }
    return [...tags, tag]
  }

  const saveNoteTagShortcuts = async (tags: string[]): Promise<boolean> => {
    if (isSaving.value) return false
    const normalized = normalizeNoteTagShortcuts(tags)
    isSaving.value = true
    try {
      const res = await userAPI.updateMe({
        preferences: { note: { tag_shortcuts: normalized } },
      })
      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        syncFromUserDetail(res.data)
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
    ensureLoaded,
    loadEditableFromState,
    addEditableTag,
    saveNoteTagShortcuts,
  }
}
