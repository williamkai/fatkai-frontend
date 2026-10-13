import type { Ref } from 'vue'

import type { NotePreviewHeadings } from '../types/notePreview'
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
  setRenderedHeadings: (headings: NotePreviewHeadings) => void
}

export function usePublicNoteDetailPageFlow(): UsePublicNoteDetailPageFlowReturn {
  const route = useRoute()
  const router = useRouter()

  const note = ref<NotePublicRead | null>(null)
  const { isLoading, getPublicNote } = usePublicNote()
  const { toc, setRenderedHeadings, scrollToHeading } = useNoteMarkdownToc()
  const guard = useAsyncGuard()

  const fetchNoteData = async (routeParam: unknown): Promise<void> => {
    note.value = null
    toc.value = []

    // 整段（含同步的 id 驗證分支）都包進 run()，理由同 useNoteDetailPageFlow.ts。
    const result = await guard.run(async () => {
      const id = parseNoteRouteId(routeParam)
      if (id === null) return { kind: 'invalid' as const }
      return { kind: 'loaded' as const, data: await getPublicNote(id) }
    })
    if (!result.ok) return

    if (result.value.kind === 'invalid') {
      void router.push({ name: 'PublicNoteList' })
      return
    }

    if (result.value.data) {
      note.value = result.value.data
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

  return {
    note,
    isLoading,
    toc,
    goBack,
    handleTocJump,
    setRenderedHeadings,
  }
}
