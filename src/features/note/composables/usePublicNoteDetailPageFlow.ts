import type { Ref } from 'vue'

import type { BaseTocItem, TocNode } from '@/composables/useAppToc'
import type { NotePublicRead } from '../types'
import { parseNoteRouteId } from '../utils/noteRouteParam'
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
  let requestSequence = 0
  let isUnmounted = false

  const fetchNoteData = async (routeParam: unknown): Promise<void> => {
    const requestId = ++requestSequence
    note.value = null
    toc.value = []

    const id = parseNoteRouteId(routeParam)
    if (id === null) {
      if (!isUnmounted && requestId === requestSequence) {
        void router.push({ name: 'PublicNoteList' })
      }
      return
    }
    const data = await getPublicNote(id)

    if (isUnmounted || requestId !== requestSequence) return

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
    (routeParam) => {
      void fetchNoteData(routeParam)
    },
    { immediate: true },
  )

  onUnmounted(() => {
    isUnmounted = true
    requestSequence += 1
  })

  return {
    note,
    isLoading,
    toc,
    goBack,
    handleTocJump,
  }
}
