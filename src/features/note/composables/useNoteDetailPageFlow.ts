import type { ComputedRef, Ref } from 'vue'

import type { BaseTocItem, TocNode } from '@/composables/useAppToc'
import { NOTE_VISIBILITY_OPTIONS } from '../constants/note-visibility'
import type { NoteRead } from '../types'
import { useNote } from './useNote'
import { useNoteMarkdownToc } from './useNoteMarkdownToc'

export interface UseNoteDetailPageFlowReturn {
  note: Ref<NoteRead | null>
  isLoading: Ref<boolean>
  toc: Ref<BaseTocItem[]>
  visibilityLabel: ComputedRef<string>
  goBack: () => void
  goToEdit: () => void
  confirmDelete: () => Promise<void>
  handleTocJump: (item: TocNode) => void
}

export function useNoteDetailPageFlow(): UseNoteDetailPageFlowReturn {
  const route = useRoute()
  const router = useRouter()

  const note = ref<NoteRead | null>(null)
  const { isLoading, getNote, deleteNote } = useNote()
  const { toc, extractFromMarkdown, scrollToHeading } = useNoteMarkdownToc()

  const fetchNoteData = async (): Promise<void> => {
    const id = Number(route.params.id)
    const data = await getNote(id)
    if (data) {
      note.value = data
      extractFromMarkdown(data.content)
    } else {
      router.back()
    }
  }

  const goBack = (): void => {
    void router.push({ name: 'NoteList' })
  }

  const goToEdit = (): void => {
    if (note.value) {
      void router.push({ name: 'NoteEdit', params: { id: note.value.id } })
    }
  }

  const visibilityLabel = computed(() => {
    if (!note.value) return ''
    return (
      NOTE_VISIBILITY_OPTIONS.find((opt) => opt.value === note.value?.visibility)?.label ?? '私人'
    )
  })

  const confirmDelete = async (): Promise<void> => {
    if (!note.value) return
    const success = await deleteNote(note.value.id)
    if (success) void router.push({ name: 'NoteList' })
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
    toc,
    visibilityLabel,
    goBack,
    goToEdit,
    confirmDelete,
    handleTocJump,
  }
}
