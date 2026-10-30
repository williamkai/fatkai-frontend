import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, nextTick, reactive, ref, type Ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VditorEditor from './VditorEditor.vue'

const mocks = vi.hoisted(() => ({
  ctor: vi.fn(),
  deferAfter: { value: false },
  pendingAfters: [] as Array<() => void>,
  destroy: vi.fn(),
  getValue: vi.fn(),
  insertMD: vi.fn(),
  setTheme: vi.fn(),
  setValue: vi.fn(),
  uploadImage: vi.fn(),
  useNoteReaderStore: vi.fn(),
  useNoteUpload: vi.fn(),
  useThemeStore: vi.fn(),
  warn: vi.fn(),
}))

vi.mock('vditor', () => ({
  default: class VditorMock {
    vditor: { element: HTMLElement }

    constructor(element: HTMLElement, options: unknown) {
      this.vditor = { element }
      mocks.ctor(element, options)
      const callbacks = options as { after?: () => void }
      if (mocks.deferAfter.value) {
        // 模擬靜態資源尚未載入完成：after 由測試手動觸發（或永遠不觸發）
        if (callbacks.after) mocks.pendingAfters.push(callbacks.after)
      } else {
        queueMicrotask(() => callbacks.after?.())
      }
    }

    destroy(): void {
      mocks.destroy()
    }

    getValue(): string {
      return String(mocks.getValue())
    }

    insertMD(markdown: string): void {
      mocks.insertMD(markdown)
    }

    setTheme(...args: string[]): void {
      mocks.setTheme(...args)
    }

    setValue(value: string): void {
      mocks.setValue(value)
    }
  },
}))

vi.mock('@/stores/theme', () => ({
  useThemeStore: mocks.useThemeStore,
}))

vi.mock('@/features/note/stores/noteReader', () => ({
  useNoteReaderStore: mocks.useNoteReaderStore,
}))

vi.mock('../composables/useNoteUpload', () => ({
  useNoteUpload: mocks.useNoteUpload,
}))

interface EditorHarnessOptions {
  height: number
  theme: string
  toolbar: unknown[]
  input: (value: string) => void
  after: () => void
  upload: {
    handler: (files: File[]) => Promise<string | null> | string | null
  }
  preview: {
    hljs: {
      style: string
      lineNumber: boolean
    }
  }
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function getEditorOptions(): EditorHarnessOptions {
  const options: unknown = mocks.ctor.mock.calls[0]?.[1]
  if (!options) throw new Error('Vditor constructor options were not captured')
  return options as EditorHarnessOptions
}

function mountEditor(
  props: { modelValue: string; initialEditorHeight?: number } = {
    modelValue: '初始內容',
  },
): VueWrapper {
  return mount(VditorEditor, {
    props,
    global: {
      stubs: {
        ElAlert: defineComponent({ template: '<aside><slot name="title" /><slot /></aside>' }),
        ElSlider: true,
        NoteFontSizeControl: true,
        RouterLink: defineComponent({ template: '<a><slot /></a>' }),
      },
    },
  })
}

describe('VditorEditor', () => {
  let canUploadImages: Ref<boolean>
  let themeState: { isDark: boolean }

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.deferAfter.value = false
    mocks.pendingAfters.length = 0
    vi.spyOn(console, 'warn').mockImplementation(mocks.warn)
    canUploadImages = ref(true)
    themeState = reactive({ isDark: false })
    mocks.getValue.mockReturnValue('初始內容')
    mocks.useThemeStore.mockReturnValue(themeState)
    mocks.useNoteReaderStore.mockReturnValue(
      reactive({
        contentFontSize: '1.15rem',
      }),
    )
    mocks.useNoteUpload.mockReturnValue({
      canUploadImages,
      uploadImage: mocks.uploadImage,
    })
    mocks.uploadImage.mockResolvedValue({
      markdown: '![image](https://example.com/image.png)\n',
      error: null,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('掛載後以安全高度、內容與亮色主題初始化，並套用實際高度', async () => {
    const wrapper = mountEditor({
      modelValue: '初始內容',
      initialEditorHeight: 100,
    })
    await flushPromises()
    const options = getEditorOptions()

    expect(options.height).toBe(500)
    expect(options.theme).toBe('classic')
    expect(options.preview.hljs).toEqual({
      style: 'github',
      lineNumber: true,
    })
    expect(options.toolbar).toContain('upload')
    expect(mocks.ctor.mock.calls[0]?.[0]).toBeInstanceOf(HTMLElement)
    expect((mocks.ctor.mock.calls[0]?.[0] as HTMLElement).style.height).toBe('500px')
    expect(mocks.setTheme).toHaveBeenCalledWith('classic', 'light', 'github')
    wrapper.unmount()
  })

  it('非有限初始高度回復預設值，不產生 NaNpx', async () => {
    const wrapper = mountEditor({
      modelValue: '',
      initialEditorHeight: Number.NaN,
    })
    await flushPromises()

    expect(getEditorOptions().height).toBe(1000)
    expect((mocks.ctor.mock.calls[0]?.[0] as HTMLElement).style.height).toBe('1000px')
    wrapper.unmount()
  })

  it('Vditor input 更新 v-model，外部 model 變更只在內容不同時 setValue', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    const options = getEditorOptions()

    options.input('使用者輸入')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['使用者輸入'])

    await wrapper.setProps({ modelValue: '外部更新' })
    expect(mocks.setValue).toHaveBeenCalledWith('外部更新')

    mocks.getValue.mockReturnValue('相同內容')
    mocks.setValue.mockClear()
    await wrapper.setProps({ modelValue: '相同內容' })
    expect(mocks.setValue).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('主題切換同步 editor、content 與 code highlight theme', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    mocks.setTheme.mockClear()

    themeState.isDark = true
    await nextTick()
    await nextTick()

    expect(mocks.setTheme).toHaveBeenCalledWith('dark', 'dark', 'github-dark')
    wrapper.unmount()
  })

  it('圖片上傳期間鎖住父層，成功使用 insertMD 並在完成後解除', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    const file = new File(['image'], 'photo.png', { type: 'image/png' })

    await expect(getEditorOptions().upload.handler([file])).resolves.toBeNull()

    expect(mocks.uploadImage).toHaveBeenCalledWith(file)
    expect(mocks.insertMD).toHaveBeenCalledWith('![image](https://example.com/image.png)\n')
    expect(wrapper.emitted('upload-pending-change')).toEqual([[true], [false]])
    wrapper.unmount()
  })

  it('上傳失敗回傳 inline error，缺檔案不改 pending state', async () => {
    mocks.uploadImage.mockResolvedValueOnce({
      markdown: null,
      error: '圖片上傳失敗',
    })
    const wrapper = mountEditor()
    await flushPromises()
    const handler = getEditorOptions().upload.handler

    await expect(handler([])).resolves.toBe('沒有讀取到檔案')
    await expect(handler([new File(['image'], 'photo.png', { type: 'image/png' })])).resolves.toBe(
      '圖片上傳失敗',
    )

    expect(mocks.insertMD).not.toHaveBeenCalled()
    expect(wrapper.emitted('upload-pending-change')).toEqual([[true], [false]])
    wrapper.unmount()
  })

  it('兩個並行上傳全部完成後才解除 pending', async () => {
    const first = createDeferred<{ markdown: string | null; error: string | null }>()
    const second = createDeferred<{ markdown: string | null; error: string | null }>()
    mocks.uploadImage.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const wrapper = mountEditor()
    await flushPromises()
    const handler = getEditorOptions().upload.handler
    const file = new File(['image'], 'photo.png', { type: 'image/png' })

    const firstUpload = handler([file])
    const secondUpload = handler([file])
    first.resolve({ markdown: null, error: '第一張失敗' })
    await firstUpload

    expect(wrapper.emitted('upload-pending-change')).toEqual([[true], [true], [true]])

    second.resolve({ markdown: '![second](url)', error: null })
    await secondUpload
    const pendingEvents = wrapper.emitted('upload-pending-change')
    expect(pendingEvents?.[pendingEvents.length - 1]).toEqual([false])
    wrapper.unmount()
  })

  it('缺少 FILES Module 時移除 upload toolbar 並顯示導覽提示', async () => {
    canUploadImages.value = false
    const wrapper = mountEditor()
    await flushPromises()

    expect(getEditorOptions().toolbar).not.toContain('upload')
    expect(wrapper.text()).toContain('貼圖需檔案模組')
    expect(wrapper.text()).toContain('檔案模組導覽')
    wrapper.unmount()
  })

  it('unmount 銷毀 Vditor；destroy 例外記錄後仍不向外拋出', async () => {
    const wrapper = mountEditor()
    await flushPromises()

    wrapper.unmount()
    expect(mocks.destroy).toHaveBeenCalledTimes(1)

    mocks.destroy.mockImplementationOnce(() => {
      throw new Error('Destroy failed')
    })
    const failingWrapper = mountEditor()
    await flushPromises()

    expect(() => failingWrapper.unmount()).not.toThrow()
    expect(mocks.warn).toHaveBeenCalledWith('Vditor destroy failed:', expect.any(Error))
  })

  it('初始化尚未完成就卸載，不在半初始化狀態 destroy，等 after 觸發後才銷毀（且只銷毀一次）', async () => {
    mocks.deferAfter.value = true
    const wrapper = mountEditor()
    await flushPromises()

    wrapper.unmount()
    expect(mocks.destroy).not.toHaveBeenCalled()

    mocks.pendingAfters[0]?.()
    expect(mocks.destroy).toHaveBeenCalledTimes(1)
  })

  describe('編輯器資源載入逾時', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      mocks.deferAfter.value = true
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('逾時仍未 ready 顯示載入失敗與重試；重試會重新初始化', async () => {
      const wrapper = mountEditor()
      await nextTick()
      expect(wrapper.text()).not.toContain('編輯器載入失敗')

      await vi.advanceTimersByTimeAsync(20_000)
      expect(wrapper.text()).toContain('編輯器載入失敗')

      const ctorCalls = mocks.ctor.mock.calls.length
      await wrapper.get('[data-test="vditor-retry"]').trigger('click')
      await nextTick()

      expect(mocks.ctor.mock.calls.length).toBe(ctorCalls + 1)
      expect(wrapper.text()).not.toContain('編輯器載入失敗')
      wrapper.unmount()
    })

    it('重試後舊實例晚到的 after 不影響新實例（計時器與 ready 狀態）', async () => {
      const wrapper = mountEditor()
      await nextTick()
      await vi.advanceTimersByTimeAsync(20_000)
      expect(wrapper.text()).toContain('編輯器載入失敗')

      await wrapper.get('[data-test="vditor-retry"]').trigger('click')
      await nextTick()
      expect(mocks.pendingAfters).toHaveLength(2)

      // 舊實例的資源這時才載完：不得清掉新實例的逾時計時器
      mocks.pendingAfters[0]?.()
      expect(vi.getTimerCount()).toBe(1)

      // 新實例仍未 ready，逾時後照常顯示失敗
      await vi.advanceTimersByTimeAsync(20_000)
      expect(wrapper.text()).toContain('編輯器載入失敗')

      wrapper.unmount()
    })

    it('在逾時前 ready 就不顯示失敗；卸載會清除計時器', async () => {
      const wrapper = mountEditor()
      await nextTick()
      mocks.pendingAfters[0]?.()
      await vi.advanceTimersByTimeAsync(20_000)
      expect(wrapper.text()).not.toContain('編輯器載入失敗')

      wrapper.unmount()
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
