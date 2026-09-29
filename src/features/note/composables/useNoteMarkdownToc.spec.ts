import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNoteMarkdownToc } from './useNoteMarkdownToc'

describe('useNoteMarkdownToc', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    vi.stubGlobal('scrollTo', vi.fn())
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      value: 25,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('擷取 h1-h6 並忽略 fenced code block 內的假標題', () => {
    const state = useNoteMarkdownToc()

    state.extractFromMarkdown('# 一級\n內容\n```md\n## 程式碼標題\n```\n### 三級  \n#### 四級')

    expect(state.toc.value).toEqual([
      { level: 1, text: '一級' },
      { level: 3, text: '三級' },
      { level: 4, text: '四級' },
    ])
  })

  it('L-072：tilde（~~~）圍欄、較長的圍欄與未關閉的圍欄內的假標題也要忽略，index 才與 Vditor 標題對得上', () => {
    const state = useNoteMarkdownToc()

    state.extractFromMarkdown(
      [
        '# 一級',
        '~~~sh',
        '## tilde 內的假標題',
        '~~~',
        '````md',
        '```',
        '### 內層三反引號不會結束外層',
        '```',
        '````',
        '## 二級',
        '```js',
        '# 未關閉圍欄內的假標題',
      ].join('\n'),
    )

    expect(state.toc.value).toEqual([
      { level: 1, text: '一級' },
      { level: 2, text: '二級' },
    ])
  })

  it('依 heading index 平滑捲動並扣除固定 header offset', () => {
    document.body.innerHTML = '<div class="vditor-reset"><h1>一</h1><h2>二</h2></div>'
    const headings = document.querySelectorAll('h1, h2')
    vi.spyOn(headings[1]!, 'getBoundingClientRect').mockReturnValue({
      bottom: 0,
      height: 0,
      left: 0,
      right: 0,
      top: 300,
      width: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    const state = useNoteMarkdownToc()

    state.scrollToHeading(1)

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 225,
      behavior: 'smooth',
    })
  })

  it('找不到 heading 時不捲動', () => {
    const state = useNoteMarkdownToc()

    state.scrollToHeading(99)

    expect(window.scrollTo).not.toHaveBeenCalled()
  })
})
