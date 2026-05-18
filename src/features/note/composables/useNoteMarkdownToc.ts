import type { BaseTocItem } from '@/composables/useAppToc'

const VDITOR_HEADING_SELECTOR =
  '.vditor-reset h1, .vditor-reset h2, .vditor-reset h3, .vditor-reset h4, .vditor-reset h5, .vditor-reset h6'

const SCROLL_OFFSET_PX = 100

export interface UseNoteMarkdownTocReturn {
  toc: Ref<BaseTocItem[]>
  extractFromMarkdown: (content: string) => void
  scrollToHeading: (index: number) => void
}

export function useNoteMarkdownToc(): UseNoteMarkdownTocReturn {
  const toc = ref<BaseTocItem[]>([])

  const extractFromMarkdown = (content: string): void => {
    const contentWithoutCode = content.replace(/```[\s\S]*?```/g, '')
    const regex = /^(#{1,6})\s+(.+)$/gm
    const headings: BaseTocItem[] = []
    let match: RegExpExecArray | null

    while ((match = regex.exec(contentWithoutCode)) !== null) {
      if (match[1] && match[2]) {
        headings.push({
          level: match[1].length,
          text: match[2].trim(),
        })
      }
    }
    toc.value = headings
  }

  const scrollToHeading = (index: number): void => {
    const headers = document.querySelectorAll(VDITOR_HEADING_SELECTOR)
    const targetHeader = headers[index]
    if (targetHeader) {
      const elementPosition = targetHeader.getBoundingClientRect().top
      const offsetPosition = elementPosition + window.scrollY - SCROLL_OFFSET_PX
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      })
    }
  }

  return {
    toc,
    extractFromMarkdown,
    scrollToHeading,
  }
}
