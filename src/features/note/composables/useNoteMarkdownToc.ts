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
    const headings: BaseTocItem[] = []
    // 依 CommonMark 逐行處理 fenced code block：反引號或 tilde 皆可，結束圍欄需同字元且不短於開頭，
    // 未關閉的圍欄一路延伸到文件結尾；圍欄內的 `#` 開頭行不是標題（Vditor 也不會渲染成 heading）
    let fence: { char: string; length: number } | null = null
    for (const line of content.split('\n')) {
      const fenceMatch = /^ {0,3}(`{3,}|~{3,})/.exec(line)
      if (fence) {
        if (
          fenceMatch?.[1] &&
          fenceMatch[1][0] === fence.char &&
          fenceMatch[1].length >= fence.length &&
          line.trim() === fenceMatch[1]
        ) {
          fence = null
        }
        continue
      }
      if (fenceMatch?.[1]) {
        fence = { char: fenceMatch[1][0]!, length: fenceMatch[1].length }
        continue
      }
      const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line)
      if (headingMatch?.[1] && headingMatch[2]) {
        headings.push({ level: headingMatch[1].length, text: headingMatch[2].trim() })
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
