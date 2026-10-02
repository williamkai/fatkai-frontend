import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NoteGuideType, NotePublicRead } from '../types'

export interface UsePublicGuideNotesReturn {
  /** 最近一次載入的導覽類型所對應的文章（依後端排序）；尚未載入、無文章或失敗時為空陣列 */
  guideNotes: Ref<NotePublicRead[]>
  isLoading: Ref<boolean>
  /** 載入並回傳該類型的導覽文章；失敗時回空陣列（已提示），呼叫端據此退回備援路徑 */
  loadGuideNotes: (type: NoteGuideType) => Promise<NotePublicRead[]>
}

export function usePublicGuideNotes(): UsePublicGuideNotesReturn {
  const guideNotes = ref<NotePublicRead[]>([])
  const isLoading = ref(false)
  // 只暫存成功結果；同一次進站內重複開同一張卡片不再重打 API
  const cache = new Map<NoteGuideType, NotePublicRead[]>()
  // 快速切換卡片時，只採用最後一次請求的結果，避免舊回應覆蓋新類型
  let latestRequestId = 0

  const loadGuideNotes = async (type: NoteGuideType): Promise<NotePublicRead[]> => {
    latestRequestId += 1
    const requestId = latestRequestId

    const cached = cache.get(type)
    if (cached) {
      guideNotes.value = cached
      isLoading.value = false
      return cached
    }

    guideNotes.value = []
    isLoading.value = true
    try {
      const res = await noteAPI.publicGuides(type)
      const notes = res.result ? res.data : []
      if (res.result) cache.set(type, notes)
      if (requestId === latestRequestId) guideNotes.value = notes
      return notes
    } catch (error) {
      if (requestId === latestRequestId) guideNotes.value = []
      showComposableApiErrorToast(error, '讀取最新導覽失敗，已改用內建指南', { variant: 'warning' })
      return []
    } finally {
      if (requestId === latestRequestId) isLoading.value = false
    }
  }

  return { guideNotes, isLoading, loadGuideNotes }
}
