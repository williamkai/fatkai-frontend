import type { BaseTocItem } from '@/composables/useAppToc'

/** 預覽完成後的實際標題與限定於該預覽的捲動能力。 */
export interface NotePreviewHeadings {
  items: BaseTocItem[]
  scrollToHeading: (index: number) => void
}
