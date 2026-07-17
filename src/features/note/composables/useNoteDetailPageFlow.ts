import type { ComputedRef, Ref } from 'vue'

import type { BaseTocItem, TocNode } from '@/composables/useAppToc'

import { NOTE_VISIBILITY_OPTIONS } from '../constants/noteVisibility'
import type { NoteRead } from '../types'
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
  goBack: () => void
  goToEdit: () => void
  confirmDelete: () => Promise<void>
  handleTocJump: (item: TocNode) => void
}

/**
 * 將路由參數解析成合法的 Note ID。
 *
 * 只接受不含小數、負號、科學記號或其他字元的正整數。
 */
function parseNoteId(routeParam: unknown): number | null {
  const rawValue = Array.isArray(routeParam) ? routeParam[0] : routeParam

  if (typeof rawValue !== 'string') return null
  if (!/^[1-9]\d*$/.test(rawValue)) return null

  const id = Number(rawValue)

  return Number.isSafeInteger(id) ? id : null
}

export function useNoteDetailPageFlow(): UseNoteDetailPageFlowReturn {
  const route = useRoute()
  const router = useRouter()

  const note = ref<NoteRead | null>(null)
  const loadError = ref<string | null>(null)

  const { isLoading, getNote, deleteNote } = useNote()
  const { toc, extractFromMarkdown, scrollToHeading } = useNoteMarkdownToc()

  const fetchNoteData = async (): Promise<void> => {
    note.value = null
    loadError.value = null

    const id = parseNoteId(route.params.id)

    if (id === null) {
      loadError.value = INVALID_NOTE_ID_MESSAGE
      return
    }

    const data = await getNote(id)

    if (!data) {
      loadError.value = NOTE_LOAD_FAILED_MESSAGE
      return
    }

    note.value = data
    extractFromMarkdown(data.content)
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

    return (
      NOTE_VISIBILITY_OPTIONS.find((option) => option.value === note.value?.visibility)?.label ??
      '私人'
    )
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

  onMounted(() => {
    void fetchNoteData()
  })

  return {
    note,
    isLoading,
    loadError,
    toc,
    visibilityLabel,
    goBack,
    goToEdit,
    confirmDelete,
    handleTocJump,
  }
}
