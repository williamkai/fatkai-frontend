import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick, reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VditorPreview from './VditorPreview.vue'
import type { NotePreviewHeadings } from '../types/notePreview'

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  useNoteReaderStore: vi.fn(),
  useThemeStore: vi.fn(),
  warn: vi.fn(),
}))

vi.mock('vditor', () => ({
  default: {
    preview: mocks.preview,
  },
}))

vi.mock('@/stores/theme', () => ({
  useThemeStore: mocks.useThemeStore,
}))

vi.mock('@/features/note/stores/noteReader', () => ({
  useNoteReaderStore: mocks.useNoteReaderStore,
}))

interface Deferred<T> {
  promise: Promise<T>
  reject: (reason: unknown) => void
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let reject: (reason: unknown) => void = () => undefined
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, reject, resolve }
}

function mountPreview(content = '# 標題'): VueWrapper {
  return mount(VditorPreview, {
    props: { content },
  })
}

describe('VditorPreview', () => {
  let themeState: { isDark: boolean }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(mocks.warn)
    themeState = reactive({ isDark: false })
    mocks.useThemeStore.mockReturnValue(themeState)
    mocks.useNoteReaderStore.mockReturnValue(
      reactive({
        contentFontSize: '1.15rem',
      }),
    )
    mocks.preview.mockImplementation(
      async (target: HTMLElement, content: string): Promise<void> => {
        target.textContent = `rendered:${content}`
      },
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('掛載時以亮色、CDN、emoji 與 highlight options render Markdown', async () => {
    const wrapper = mountPreview('# 標題')
    await flushPromises()

    expect(mocks.preview).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      '# 標題',
      expect.objectContaining({
        mode: 'light',
        theme: { current: 'light' },
        hljs: {
          style: 'github',
          lineNumber: true,
        },
      }),
    )
    expect(wrapper.text()).toContain('rendered:# 標題')
    expect(wrapper.get('.markdown-body').attributes('aria-busy')).toBe('false')
    expect(wrapper.get('.markdown-body').attributes('style')).toContain(
      '--note-content-font-size: 1.15rem',
    )
    wrapper.unmount()
  })

  it('傳入 transform 以停用 Mermaid 區塊', async () => {
    const wrapper = mountPreview('```mermaid\ngraph TD\n```')
    await flushPromises()

    const options = mocks.preview.mock.calls[0]?.[2] as { transform: (html: string) => string }
    expect(options.transform('<div class="language-mermaid">x</div>')).not.toContain(
      'class="language-mermaid"',
    )
    wrapper.unmount()
  })

  it('空內容清空 host 且不呼叫 Vditor', async () => {
    const wrapper = mountPreview('')
    await flushPromises()

    expect(mocks.preview).not.toHaveBeenCalled()
    expect(wrapper.get('.markdown-body').attributes('aria-busy')).toBe('false')
    wrapper.unmount()
  })

  it('render 失敗顯示原始 Markdown 與 retry，重試成功後移除警示', async () => {
    mocks.preview
      .mockRejectedValueOnce(new Error('Asset unavailable'))
      .mockImplementationOnce(async (target: HTMLElement): Promise<void> => {
        target.textContent = 'retry rendered'
      })
    const wrapper = mountPreview('# 原始內容')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('筆記預覽載入失敗')
    expect(wrapper.get('pre').text()).toBe('# 原始內容')
    expect(mocks.warn).toHaveBeenCalledWith('[Vditor preview]', expect.any(Error))

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('retry rendered')
    wrapper.unmount()
  })

  it('內容快速變更時只保留最新 render target', async () => {
    const first = createDeferred<void>()
    const second = createDeferred<void>()
    mocks.preview
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(async (target: HTMLElement, content: string) => {
        target.textContent = content
        return second.promise
      })
    const wrapper = mountPreview('舊內容')
    await nextTick()

    await wrapper.setProps({ content: '新內容' })
    second.resolve(undefined)
    await flushPromises()
    first.resolve(undefined)
    await flushPromises()

    const host = wrapper.get('.markdown-body > div').element
    expect(host.childElementCount).toBe(1)
    expect(host.textContent).toBe('新內容')
    expect(wrapper.get('.markdown-body').attributes('aria-busy')).toBe('false')
    wrapper.unmount()
  })

  it('切換暗色主題重新 render 並使用暗色 highlight', async () => {
    const wrapper = mountPreview('內容')
    await flushPromises()
    mocks.preview.mockClear()

    themeState.isDark = true
    await nextTick()
    await flushPromises()

    expect(mocks.preview).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      '內容',
      expect.objectContaining({
        mode: 'dark',
        theme: { current: 'dark' },
        hljs: {
          style: 'github-dark',
          lineNumber: true,
        },
      }),
    )
    wrapper.unmount()
  })

  it('unmount 後失敗的舊 render 不顯示警示也不記錄誤導訊息', async () => {
    const deferred = createDeferred<void>()
    mocks.preview.mockReturnValueOnce(deferred.promise)
    const wrapper = mountPreview('內容')
    await nextTick()

    wrapper.unmount()
    deferred.reject(new Error('Late failure'))
    await flushPromises()

    expect(mocks.warn).not.toHaveBeenCalled()
  })
  it('TOC 從實際 DOM 擷取 Setext、HTML 與內嵌格式標題，只捲動自己的預覽', async () => {
    mocks.preview.mockImplementationOnce(async (target: HTMLElement): Promise<void> => {
      target.innerHTML =
        '<h1>Setext</h1><h2>HTML <em>格式</em></h2><pre><code># 假標題</code></pre>'
    })
    const wrapper = mountPreview('Setext\n===\n<h2>HTML <em>格式</em></h2>')
    await flushPromises()
    const updates = wrapper.emitted('headings-ready')!
    const headings = updates[updates.length - 1]![0] as NotePreviewHeadings
    expect(headings.items).toEqual([
      { level: 1, text: 'Setext' },
      { level: 2, text: 'HTML 格式' },
    ])
    const target = wrapper.get('h2').element
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({ top: 300 } as DOMRect)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    headings.scrollToHeading(1)
    expect(scroll).toHaveBeenCalledWith({ top: 200 + window.scrollY, behavior: 'smooth' })
    headings.scrollToHeading(999)
    expect(scroll).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})
