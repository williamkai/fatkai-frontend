import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TocNode } from '@/composables/useAppToc'
import { createNoteRead } from '../test/fixtures'
import type { NoteRead } from '../types'
import type { UseNoteReturn } from './useNote'
import { useNoteDetailPageFlow, type UseNoteDetailPageFlowReturn } from './useNoteDetailPageFlow'

const mocks = vi.hoisted(() => ({
  deleteNote: vi.fn(),
  extractFromMarkdown: vi.fn(),
  getNote: vi.fn(),
  push: vi.fn(),
  route: {
    params: {} as Record<string, unknown>,
  },
  scrollToHeading: vi.fn(),
  useNote: vi.fn(),
  useNoteMarkdownToc: vi.fn(),
}))

vi.mock('./useNote', () => ({
  useNote: mocks.useNote,
}))

vi.mock('./useNoteMarkdownToc', () => ({
  useNoteMarkdownToc: mocks.useNoteMarkdownToc,
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({
    push: mocks.push,
  }),
}))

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

interface MountedNoteDetailFlow {
  state: UseNoteDetailPageFlowReturn
  unmount: () => void
}

function mountNoteDetailFlow(): MountedNoteDetailFlow {
  let captured: UseNoteDetailPageFlowReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useNoteDetailPageFlow()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Note detail flow was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

function createTocNode(id = 0): TocNode {
  return {
    id,
    level: 1,
    text: '標題',
    hasChildren: false,
    parentId: null,
  }
}

describe('useNoteDetailPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.route.params = reactive({ id: '9' })
    const useNoteState: UseNoteReturn = {
      createNote: vi.fn(),
      deleteNote: mocks.deleteNote,
      getNote: mocks.getNote,
      isLoading: ref(false),
      isSaving: ref(false),
      updateNote: vi.fn(),
    }
    mocks.useNote.mockReturnValue(useNoteState)
    mocks.useNoteMarkdownToc.mockReturnValue({
      extractFromMarkdown: mocks.extractFromMarkdown,
      scrollToHeading: mocks.scrollToHeading,
      toc: ref([]),
    })
    mocks.deleteNote.mockResolvedValue(true)
    mocks.getNote.mockResolvedValue(createNoteRead())
  })

  it('合法 ID 載入筆記、產生 TOC 並顯示可見性文字', async () => {
    const note = createNoteRead({ visibility: 'public' })
    mocks.getNote.mockResolvedValueOnce(note)
    const { state, unmount } = mountNoteDetailFlow()
    await flushPromises()

    expect(mocks.getNote).toHaveBeenCalledWith(9)
    expect(state.note.value).toEqual(note)
    expect(state.loadError.value).toBeNull()
    expect(state.visibilityLabel.value).toBe('公開')
    expect(state.visibilityHint.value).toBe('')
    expect(mocks.extractFromMarkdown).toHaveBeenCalledWith(note.content)
    unmount()
  })

  it.each([
    ['pending', '審核中', '管理員核准'],
    ['rejected', '已駁回', '重新送出'],
  ] as const)('%s 狀態顯示對應文字與補充說明', async (visibility, label, hintFragment) => {
    mocks.getNote.mockResolvedValueOnce(createNoteRead({ visibility }))
    const { state, unmount } = mountNoteDetailFlow()
    await flushPromises()

    expect(state.visibilityLabel.value).toBe(label)
    expect(state.visibilityHint.value).toContain(hintFragment)
    unmount()
  })

  it.each(['abc', '0', '-1', '1.5', '1e3'])('無效 ID %s 不打 API 並提供可操作錯誤', async (id) => {
    mocks.route.params = reactive({ id })
    const { state, unmount } = mountNoteDetailFlow()
    await flushPromises()

    expect(mocks.getNote).not.toHaveBeenCalled()
    expect(state.note.value).toBeNull()
    expect(state.loadError.value).toContain('筆記網址無效')
    unmount()
  })

  it('合法 ID 但無資料時顯示權限／不存在／連線的統一錯誤', async () => {
    mocks.getNote.mockResolvedValueOnce(null)
    const { state, unmount } = mountNoteDetailFlow()
    await flushPromises()

    expect(state.note.value).toBeNull()
    expect(state.loadError.value).toContain('可能不存在')
    expect(mocks.extractFromMarkdown).not.toHaveBeenCalled()
    unmount()
  })

  it('快速換 ID 時只採用最新 response', async () => {
    const first = createDeferred<NoteRead | null>()
    const second = createDeferred<NoteRead | null>()
    mocks.getNote.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountNoteDetailFlow()
    await nextTick()

    mocks.route.params.id = '10'
    await nextTick()
    second.resolve(createNoteRead({ id: 10, title: '最新筆記' }))
    await flushPromises()
    first.resolve(createNoteRead({ id: 9, title: '過期筆記' }))
    await flushPromises()

    expect(state.note.value).toMatchObject({ id: 10, title: '最新筆記' })
    expect(mocks.extractFromMarkdown).toHaveBeenCalledTimes(1)
    expect(mocks.extractFromMarkdown).toHaveBeenCalledWith('# 標題\n\n內容')
    unmount()
  })

  it('返回、編輯、TOC 與成功刪除導向正確頁面', async () => {
    const { state, unmount } = mountNoteDetailFlow()
    await flushPromises()

    state.goBack()
    state.goToEdit()
    state.handleTocJump(createTocNode(2))
    await state.confirmDelete()

    expect(mocks.push).toHaveBeenCalledWith({ name: 'NoteList' })
    expect(mocks.push).toHaveBeenCalledWith({
      name: 'NoteEdit',
      params: { id: 9 },
    })
    expect(mocks.scrollToHeading).toHaveBeenCalledWith(2)
    expect(mocks.deleteNote).toHaveBeenCalledWith(9)
    expect(mocks.push).toHaveBeenLastCalledWith({ name: 'NoteList' })
    unmount()
  })

  it('刪除取消／失敗時留在詳情頁', async () => {
    mocks.deleteNote.mockResolvedValueOnce(false)
    const { state, unmount } = mountNoteDetailFlow()
    await flushPromises()
    mocks.push.mockClear()

    await state.confirmDelete()

    expect(mocks.push).not.toHaveBeenCalled()
    unmount()
  })

  it('unmount 後到達的 response 不再更新頁面或 TOC', async () => {
    const deferred = createDeferred<NoteRead | null>()
    mocks.getNote.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountNoteDetailFlow()
    await nextTick()

    unmount()
    deferred.resolve(createNoteRead())
    await flushPromises()

    expect(state.note.value).toBeNull()
    expect(mocks.extractFromMarkdown).not.toHaveBeenCalled()
  })
})
