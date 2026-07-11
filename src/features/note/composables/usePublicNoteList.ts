import { noteAPI } from '../api'
import type { NotePublicListRead, NotePublicQueryParams } from '../types'

export interface UsePublicNoteListReturn {
  isLoading: Ref<boolean>
  notes: Ref<NotePublicListRead[]>
  total: Ref<number>
  queryParams: NotePublicQueryParams
  fetchNotes: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
}

export function usePublicNoteList(): UsePublicNoteListReturn {
  const {
    list: notes,
    total,
    queryParams,
    fetchData: fetchNotes,
    handleSearch,
    changePage,
    isLoading,
  } = useBaseList<NotePublicListRead, NotePublicQueryParams>(
    { list: noteAPI.publicList },
    {
      page: 1,
      per_page: 12,
      keyword: '',
    },
  )

  onMounted(() => {
    void fetchNotes()
  })

  return {
    isLoading,
    notes,
    total,
    queryParams,
    fetchNotes,
    handleSearch,
    changePage,
  }
}
