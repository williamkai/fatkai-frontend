import { describe, expect, it, vi } from 'vitest'
import { useNoteMarkdownToc } from './useNoteMarkdownToc'

describe('useNoteMarkdownToc', () => {
  it('以預覽回傳的實際標題更新 TOC，跳轉限定在該預覽', () => {
    const state = useNoteMarkdownToc()
    const scroll = vi.fn()
    const items = [
      { level: 1, text: 'Setext 標題' },
      { level: 2, text: 'HTML 標題' },
    ]
    state.setRenderedHeadings({ items, scrollToHeading: scroll })
    expect(state.toc.value).toEqual(items)
    state.scrollToHeading(1)
    expect(scroll).toHaveBeenCalledWith(1)
  })
  it('尚未渲染時不捲動，重新渲染清空標題與更新捲動能力', () => {
    const state = useNoteMarkdownToc()
    expect(() => state.scrollToHeading(0)).not.toThrow()
    const first = vi.fn()
    const second = vi.fn()
    state.setRenderedHeadings({ items: [{ level: 1, text: '舊文' }], scrollToHeading: first })
    state.setRenderedHeadings({ items: [], scrollToHeading: second })
    expect(state.toc.value).toEqual([])
    state.scrollToHeading(0)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith(0)
  })
})
