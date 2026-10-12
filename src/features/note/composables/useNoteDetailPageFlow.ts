import type { ComputedRef, Ref } from 'vue'

import type { NotePreviewHeadings } from '../types/notePreview'
import type { BaseTocItem, TocNode } from '@/composables/useAppToc'

import { NOTE_VISIBILITY_STATE_META } from '../constants/noteVisibility'
import type { NoteRead } from '../types'
import { parseNoteRouteId } from '../utils/noteRouteParam'
import { useNote } from './useNote'
import { useNoteMarkdownToc } from './useNoteMarkdownToc'

const INVALID_NOTE_ID_MESSAGE = '筆記網址無效，請返回筆記列表重新選擇。'
const NOTE_LOAD_FAILED_MESSAGE =
  '無法載入這則筆記；筆記可能不存在、你沒有查看權限，或目前連線異常。'

export interface UseNoteDetailPageFlowReturn {
  note: Ref<NoteRead | null>
  isLoading: Ref<boolean>
  loadError: Ref<string | null>
  toc: Ref<BaseTocItem[]>
  visibilityLabel: ComputedRef<string>
  visibilityBadgeClass: ComputedRef<string>
  /** pending/rejected 時顯示的補充說明；private/public 時為空字串。 */
  visibilityHint: ComputedRef<string>
  goBack: () => void
  goToEdit: () => void
  confirmDelete: () => Promise<void>
  handleTocJump: (item: TocNode) => void
  setRenderedHeadings: (headings: NotePreviewHeadings) => void
}

export function useNoteDetailPageFlow(): UseNoteDetailPageFlowReturn {
  const route = useRoute()
  const router = useRouter()

  const note = ref<NoteRead | null>(null)
  const loadError = ref<string | null>(null)

  const { isLoading, getNote, deleteNote } = useNote()
  const { toc, setRenderedHeadings, scrollToHeading } = useNoteMarkdownToc()
  const guard = useAsyncGuard()

  const fetchNoteData = async (routeParam: unknown): Promise<void> => {
    note.value = null
    loadError.value = null
    toc.value = []

    // 整段（含同步的 id 驗證分支）都包進 run()，確保每次呼叫都會推進 generation——
    // 否則「id 無效」這種不需要 await 的分支不會讓正在進行中的舊請求變成過期。
    const result = await guard.run(async () => {
      const id = parseNoteRouteId(routeParam)
      if (id === null) return { kind: 'invalid' as const }
      return { kind: 'loaded' as const, data: await getNote(id) }
    })
    if (!result.ok) return

    if (result.value.kind === 'invalid') {
      loadError.value = INVALID_NOTE_ID_MESSAGE
      return
    }
    if (!result.value.data) {
      loadError.value = NOTE_LOAD_FAILED_MESSAGE
      return
    }

    note.value = result.value.data
  }

  const goBack = (): void => {
    void router.push({ name: 'NoteList' })
  }

  const goToEdit = (): void => {
    if (!note.value) return

    void router.push({
      name: 'NoteEdit',
      params: {
        id: note.value.id,
      },
    })
  }

  const visibilityLabel = computed(() => {
    if (!note.value) return ''
    return NOTE_VISIBILITY_STATE_META[note.value.visibility].label
  })

  const visibilityBadgeClass = computed(() => {
    if (!note.value) return ''
    return NOTE_VISIBILITY_STATE_META[note.value.visibility].badgeClass
  })

  const visibilityHint = computed(() => {
    switch (note.value?.visibility) {
      case 'pending':
        return '審核中，管理員核准後才會出現在全站文章列表。'
      case 'rejected':
        return '已被管理員駁回；編輯後重新送出即可再次申請公開。'
      default:
        return ''
    }
  })

  const confirmDelete = async (): Promise<void> => {
    if (!note.value) return

    const success = await deleteNote(note.value.id)

    if (success) {
      void router.push({ name: 'NoteList' })
    }
  }

  const handleTocJump = (item: TocNode): void => {
    scrollToHeading(item.id)
  }

  watch(
    () => route.params.id,
    (routeParam) => {
      void fetchNoteData(routeParam)
    },
    { immediate: true },
  )

  return {
    note,
    isLoading,
    loadError,
    toc,
    visibilityLabel,
    visibilityBadgeClass,
    visibilityHint,
    goBack,
    goToEdit,
    confirmDelete,
    handleTocJump,
    setRenderedHeadings,
  }
}
