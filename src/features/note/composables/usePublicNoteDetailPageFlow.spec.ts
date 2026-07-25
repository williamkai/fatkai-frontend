import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TocNode } from '@/composables/useAppToc'
import { createPublicNoteRead } from '../test/fixtures'
import type { NotePublicRead } from '../types'
import type { UsePublicNoteReturn } from './usePublicNote'
import {
  usePublicNoteDetailPageFlow,
  type UsePublicNoteDetailPageFlowReturn,
} from './usePublicNoteDetailPageFlow'

const mocks = vi.hoisted(() => ({
  extractFromMarkdown: vi.fn(),
  getPublicNote: vi.fn(),
  push: vi.fn(),
  route: {
    params: {} as Record<string, unknown>,
  },
  scrollToHeading: vi.fn(),
  useNoteMarkdownToc: vi.fn(),
  usePublicNote: vi.fn(),
}))

vi.mock('./usePublicNote', () => ({
  usePublicNote: mocks.usePublicNote,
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

interface MountedPublicDetailFlow {
  state: UsePublicNoteDetailPageFlowReturn
  unmount: () => void
}

function mountPublicDetailFlow(): MountedPublicDetailFlow {
  let captured: UsePublicNoteDetailPageFlowReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = usePublicNoteDetailPageFlow()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Public Note detail flow was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('usePublicNoteDetailPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.route.params = reactive({ id: '12' })
    const usePublicNoteState: UsePublicNoteReturn = {
      getPublicNote: mocks.getPublicNote,
      isLoading: ref(false),
    }
    mocks.usePublicNote.mockReturnValue(usePublicNoteState)
    mocks.useNoteMarkdownToc.mockReturnValue({
      extractFromMarkdown: mocks.extractFromMarkdown,
      scrollToHeading: mocks.scrollToHeading,
      toc: ref([]),
    })
    mocks.getPublicNote.mockResolvedValue(createPublicNoteRead())
  })

  it('合法 ID 載入公開筆記並產生 TOC', async () => {
    const note = createPublicNoteRead()
    mocks.getPublicNote.mockResolvedValueOnce(note)
    const { state, unmount } = mountPublicDetailFlow()
    await flushPromises()

    expect(mocks.getPublicNote).toHaveBeenCalledWith(12)
    expect(state.note.value).toEqual(note)
    expect(mocks.extractFromMarkdown).toHaveBeenCalledWith(note.content)
    expect(mocks.push).not.toHaveBeenCalled()
    unmount()
  })

  it.each(['abc', '0', '-1', '1.5'])('無效公開 ID %s 不打 API 並返回公開列表', async (id) => {
    mocks.route.params = reactive({ id })
    const { state, unmount } = mountPublicDetailFlow()
    await flushPromises()

    expect(mocks.getPublicNote).not.toHaveBeenCalled()
    expect(state.note.value).toBeNull()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'PublicNoteList' })
    unmount()
  })

  it('找不到或無權查看公開筆記時返回公開列表', async () => {
    mocks.getPublicNote.mockResolvedValueOnce(null)
    const { state, unmount } = mountPublicDetailFlow()
    await flushPromises()

    expect(state.note.value).toBeNull()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'PublicNoteList' })
    unmount()
  })

  it('快速換 ID 時只採用最新公開 response', async () => {
    const first = createDeferred<NotePublicRead | null>()
    const second = createDeferred<NotePublicRead | null>()
    mocks.getPublicNote.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountPublicDetailFlow()
    await nextTick()

    mocks.route.params.id = '13'
    await nextTick()
    second.resolve(createPublicNoteRead({ id: 13, title: '最新公開筆記' }))
    await flushPromises()
    first.resolve(createPublicNoteRead({ id: 12, title: '過期公開筆記' }))
    await flushPromises()

    expect(state.note.value).toMatchObject({ id: 13, title: '最新公開筆記' })
    expect(mocks.extractFromMarkdown).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('返回與 TOC jump 委派正確行為', async () => {
    const { state, unmount } = mountPublicDetailFlow()
    await flushPromises()
    const item: TocNode = {
      id: 3,
      level: 2,
      text: '公開標題',
      hasChildren: false,
      parentId: null,
    }

    state.goBack()
    state.handleTocJump(item)

    expect(mocks.push).toHaveBeenCalledWith({ name: 'PublicNoteList' })
    expect(mocks.scrollToHeading).toHaveBeenCalledWith(3)
    unmount()
  })

  it('unmount 後到達的 response 不更新資料或導向', async () => {
    const deferred = createDeferred<NotePublicRead | null>()
    mocks.getPublicNote.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountPublicDetailFlow()
    await nextTick()

    unmount()
    deferred.resolve(null)
    await flushPromises()

    expect(state.note.value).toBeNull()
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
