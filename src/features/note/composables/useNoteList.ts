import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NoteListRead, NoteQueryParams, NoteVisibilityState } from '../types'

export interface UseNoteListOptions {
  /** 為 true 時於 onMounted 自動拉列表（筆記清單頁用） */
  fetchListOnMount?: boolean
}

export interface UseNoteListReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  notes: Ref<NoteListRead[]>
  total: Ref<number>
  queryParams: NoteQueryParams
  fetchNotes: () => Promise<void>
  handleSearch: () => void
  handleTagFilter: (tag: string) => void
  handleVisibilityFilter: (visibility: NoteVisibilityState | undefined) => void
  changePage: (page: number) => void
  handleDelete: (note: NoteListRead) => void
}

export function useNoteList(options?: UseNoteListOptions): UseNoteListReturn {
  const {
    list: notes,
    total,
    queryParams,
    fetchData: fetchNotes,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
    loadError,
  } = useBaseList<NoteListRead, NoteQueryParams>(noteAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
  })

  const handleDelete = (note: NoteListRead): void => {
    baseDelete(note.id, `確定要刪除「${note.title}」嗎？`, (err: unknown) => {
      showComposableApiErrorToast(err, '刪除失敗，請稍後再試')
    })
  }

  /** 後端 tag 精確比對且 min_length=1；空字串一律正規化為 undefined，避免送出後 422。 */
  const handleTagFilter = (tag: string): void => {
    const normalized = tag.trim() || undefined
    // Enter 套用後再 blur 會以同一個標籤再呼叫一次，相同就略過，避免同一條件連發兩個請求
    if (normalized === queryParams.tag) return
    queryParams.tag = normalized
    handleSearch()
  }

  /** undefined 代表「全部」，不帶 visibility 查詢參數（axios 預設會跳過 undefined 值）。 */
  const handleVisibilityFilter = (visibility: NoteVisibilityState | undefined): void => {
    queryParams.visibility = visibility
    handleSearch()
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchNotes()
    })
  }

  return {
    isLoading,
    loadError,
    notes,
    total,
    queryParams,
    fetchNotes,
    handleSearch,
    handleTagFilter,
    handleVisibilityFilter,
    changePage,
    handleDelete,
  }
}
