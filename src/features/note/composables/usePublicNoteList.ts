import { noteAPI } from '../api'
import type { NotePublicListRead, NotePublicQueryParams } from '../types'

export interface UsePublicNoteListReturn {
  isLoading: Ref<boolean>
  notes: Ref<NotePublicListRead[]>
  total: Ref<number>
  queryParams: NotePublicQueryParams
  fetchNotes: () => Promise<void>
  handleSearch: () => void
  handleTagFilter: (tag: string) => void
  changePage: (page: number) => void
}

export interface UsePublicNoteListOptions {
  /** 初始標籤篩選（例如導覽頁固定顯示某個標籤的公開文章），對齊 NotePublicQueryParams.tag */
  tag?: string
}

export function usePublicNoteList(options?: UsePublicNoteListOptions): UsePublicNoteListReturn {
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
      tag: options?.tag,
    },
  )

  /** 後端 tag 精確比對且 min_length=1；空字串一律正規化為 undefined，避免送出後 422（比照 useNoteList.ts）。 */
  const handleTagFilter = (tag: string): void => {
    queryParams.tag = tag.trim() || undefined
    handleSearch()
  }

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
    handleTagFilter,
    changePage,
  }
}
