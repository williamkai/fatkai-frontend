import { AppError } from '@/core/errors'
import { noteAPI } from '../api'
import type { NoteRead, NoteQueryParams } from '../types'

export function useNoteList() {
  const {
    list: notes,
    total,
    queryParams,
    fetchData: fetchNotes,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<NoteRead, NoteQueryParams>(noteAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
  })

  const handleDelete = (note: NoteRead) => {
    baseDelete(note.id, `確定要永久刪除「${note.title}」嗎？`, (err: unknown) => {
      if (err instanceof AppError && !err.handled) {
        ElMessage.error('刪除失敗，請稍後再試')
      }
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
