import { noteAPI } from '../api'
import type { NotePublicListRead, NotePublicQueryParams } from '../types'

export interface UsePublicNoteListReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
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
    loadError,
  } = useBaseList<NotePublicListRead, NotePublicQueryParams>(
    { list: noteAPI.publicList },
    {
      page: 1,
      per_page: 12,
      keyword: '',
      // 與 handleTagFilter 同一套正規化：網址帶入的空字串或空白不可原樣送出（後端 tag min_length=1）
      tag: options?.tag?.trim() || undefined,
    },
  )

  /** 後端 tag 精確比對且 min_length=1；空字串一律正規化為 undefined，避免送出後 422（比照 useNoteList.ts）。 */
  const handleTagFilter = (tag: string): void => {
    const normalized = tag.trim() || undefined
    // Enter 套用後再 blur 會以同一個標籤再呼叫一次，相同就略過，避免同一條件連發兩個請求
    if (normalized === queryParams.tag) return
    queryParams.tag = normalized
    handleSearch()
  }

  onMounted(() => {
    void fetchNotes()
  })

  return {
    isLoading,
    loadError,
    notes,
    total,
    queryParams,
    fetchNotes,
    handleSearch,
    handleTagFilter,
    changePage,
  }
}
