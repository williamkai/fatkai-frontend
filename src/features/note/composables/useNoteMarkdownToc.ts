import type { BaseTocItem } from '@/composables/useAppToc'
import type { NotePreviewHeadings } from '../types/notePreview'

export interface UseNoteMarkdownTocReturn {
  toc: Ref<BaseTocItem[]>
  setRenderedHeadings: (headings: NotePreviewHeadings) => void
  scrollToHeading: (index: number) => void
}

export function useNoteMarkdownToc(): UseNoteMarkdownTocReturn {
  const toc = ref<BaseTocItem[]>([])

  let previewScroll: ((index: number) => void) | null = null
  const setRenderedHeadings = (headings: NotePreviewHeadings): void => {
    toc.value = headings.items
    previewScroll = headings.scrollToHeading
  }
  const scrollToHeading = (index: number): void => {
    previewScroll?.(index)
  }

  return {
    toc,
    setRenderedHeadings,
    scrollToHeading,
  }
}
