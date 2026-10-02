import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NoteGuideType, NotePublicRead } from '../types'

export interface LoadGuideNotesOptions {
  /** 讀取失敗時的提示文字；null 表示呼叫端已有備援呈現，不另外提示。預設 '讀取導覽失敗' */
  errorMessage?: string | null
}

export interface UsePublicGuideNotesReturn {
  /** 最近一次載入的導覽類型所對應的文章（依後端排序）；尚未載入、無文章或失敗時為空陣列 */
  guideNotes: Ref<NotePublicRead[]>
  isLoading: Ref<boolean>
  /** 載入並回傳該類型的導覽文章；回傳 null 代表讀取失敗（與「沒有文章」的空陣列區分） */
  loadGuideNotes: (
    type: NoteGuideType,
    options?: LoadGuideNotesOptions,
  ) => Promise<NotePublicRead[] | null>
}

export function usePublicGuideNotes(): UsePublicGuideNotesReturn {
  const guideNotes = ref<NotePublicRead[]>([])
  const isLoading = ref(false)
  // 只暫存成功結果；同一次進站內重複開同一張卡片不再重打 API
  const cache = new Map<NoteGuideType, NotePublicRead[]>()
  // 快速切換卡片時，只採用最後一次請求的結果，避免舊回應覆蓋新類型
  let latestRequestId = 0

  const loadGuideNotes = async (
    type: NoteGuideType,
    options: LoadGuideNotesOptions = {},
  ): Promise<NotePublicRead[] | null> => {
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
      const message = options.errorMessage === undefined ? '讀取導覽失敗' : options.errorMessage
      if (message !== null) showComposableApiErrorToast(error, message, { variant: 'warning' })
      return null
    } finally {
      if (requestId === latestRequestId) isLoading.value = false
    }
  }

  return { guideNotes, isLoading, loadGuideNotes }
}
