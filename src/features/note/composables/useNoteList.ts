import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NoteListRead, NoteQueryParams } from '../types'

export interface UseNoteListOptions {
  /** 為 true 時於 onMounted 自動拉列表（筆記清單頁用） */
  fetchListOnMount?: boolean
}

export function useNoteList(options?: UseNoteListOptions) {
  const {
    list: notes,
    total,
    queryParams,
    fetchData: fetchNotes,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<NoteListRead, NoteQueryParams>(noteAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
  })

  const handleDelete = (note: NoteListRead) => {
    baseDelete(note.id, `確定要永久刪除「${note.title}」嗎？`, (err: unknown) => {
      showComposableApiErrorToast(err, '刪除失敗，請稍後再試')
    })
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchNotes()
    })
  }

  return {
    isLoading,
    notes,
    total,
    queryParams,
    fetchNotes,
    handleSearch,
    changePage,
    handleDelete,
  }
}
