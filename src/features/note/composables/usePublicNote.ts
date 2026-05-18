import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NotePublicRead } from '../types'

export interface UsePublicNoteReturn {
  isLoading: Ref<boolean>
  getPublicNote: (id: number) => Promise<NotePublicRead | null>
}

export function usePublicNote(): UsePublicNoteReturn {
  const isLoading = ref(false)

  const getPublicNote = async (id: number): Promise<NotePublicRead | null> => {
    isLoading.value = true
    try {
      const res = await noteAPI.publicGetById(id)
      return res.result ? res.data : null
    } catch (error) {
      showComposableApiErrorToast(error, '讀取文章失敗', { silentCodes: ['RES_NOT_FOUND'] })
      return null
    } finally {
      isLoading.value = false
    }
  }

  return {
    isLoading,
    getPublicNote,
  }
}
