import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NotePublicRead } from '../types'

export interface UsePublicNoteReturn {
  isLoading: Ref<boolean>
  getPublicNote: (id: number) => Promise<NotePublicRead | null>
}

export function usePublicNote(): UsePublicNoteReturn {
  const isLoading = ref(false)
  let loadingRequestCount = 0

  const getPublicNote = async (id: number): Promise<NotePublicRead | null> => {
    loadingRequestCount += 1
    isLoading.value = true
    try {
      const res = await noteAPI.publicGetById(id)
      return res.result ? res.data : null
    } catch (error) {
      showComposableApiErrorToast(error, '讀取文章失敗', { silentCodes: ['RES_NOT_FOUND'] })
      return null
    } finally {
      loadingRequestCount -= 1
      isLoading.value = loadingRequestCount > 0
    }
  }

  return {
    isLoading,
    getPublicNote,
  }
}
