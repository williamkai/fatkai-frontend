import type { Ref } from 'vue'

import type { BaseTocItem, TocNode } from '@/composables/useAppToc'
import type { NotePublicRead } from '../types'
import { useNoteMarkdownToc } from './useNoteMarkdownToc'
import { usePublicNote } from './usePublicNote'

export interface UsePublicNoteDetailPageFlowReturn {
  note: Ref<NotePublicRead | null>
  isLoading: Ref<boolean>
  toc: Ref<BaseTocItem[]>
  goBack: () => void
  handleTocJump: (item: TocNode) => void
}

export function usePublicNoteDetailPageFlow(): UsePublicNoteDetailPageFlowReturn {
  const route = useRoute()
  const router = useRouter()

  const note = ref<NotePublicRead | null>(null)
  const { isLoading, getPublicNote } = usePublicNote()
  const { toc, extractFromMarkdown, scrollToHeading } = useNoteMarkdownToc()

  const fetchNoteData = async (): Promise<void> => {
    const id = Number(route.params.id)
    const data = await getPublicNote(id)
    if (data) {
      note.value = data
      extractFromMarkdown(data.content)
    } else {
      void router.push({ name: 'PublicNoteList' })
    }
  }

  const goBack = (): void => {
    void router.push({ name: 'PublicNoteList' })
  }

  const handleTocJump = (item: TocNode): void => {
    scrollToHeading(item.id)
  }

  watch(
    () => route.params.id,
    () => {
      void fetchNoteData()
    },
  )

  onMounted(() => {
    void fetchNoteData()
  })

  return {
    note,
    isLoading,
    toc,
    goBack,
    handleTocJump,
  }
}
