import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { noteAPI } from '../api'
import type { NotePublicListRead, NotePublicQueryParams } from '../types'

export interface UsePublicNoteListReturn {
  isLoading: Ref<boolean>
  notes: Ref<NotePublicListRead[]>
  total: Ref<number>
  queryParams: NotePublicQueryParams
  fetchNotes: () => Promise<void>
  handleSearch: () => Promise<void>
  changePage: (page: number) => Promise<void>
}

export function usePublicNoteList(): UsePublicNoteListReturn {
  const isLoading = ref(false)
  const notes = ref<NotePublicListRead[]>([])
  const total = ref(0)
  const queryParams = reactive<NotePublicQueryParams>({
    page: 1,
    per_page: 12,
    keyword: '',
  })

  const fetchNotes = async (): Promise<void> => {
    isLoading.value = true
    try {
      const res = await noteAPI.publicList(queryParams)
      if (res.result && res.data) {
        notes.value = res.data.items
        total.value = res.data.total
      }
    } catch (error) {
      showComposableApiErrorToast(error, '讀取公開文章失敗')
    } finally {
      isLoading.value = false
    }
  }

  const handleSearch = async (): Promise<void> => {
    queryParams.page = 1
    await fetchNotes()
  }

  const changePage = async (page: number): Promise<void> => {
    queryParams.page = page
    await fetchNotes()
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
    changePage,
  }
}
