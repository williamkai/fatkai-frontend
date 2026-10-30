import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPublicNoteListRead, createPublicNoteListResponse } from '../test/fixtures'
import { usePublicNoteList, type UsePublicNoteListReturn } from './usePublicNoteList'

const mocks = vi.hoisted(() => ({
  publicList: vi.fn(),
}))

vi.mock('../api', () => ({
  noteAPI: {
    publicList: mocks.publicList,
  },
}))

interface MountedPublicNoteList {
  state: UsePublicNoteListReturn
  unmount: () => void
}

function mountPublicNoteList(options?: { tag?: string }): MountedPublicNoteList {
  let captured: UsePublicNoteListReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = usePublicNoteList(options)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Public Note list was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('usePublicNoteList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.publicList.mockResolvedValue(createPublicNoteListResponse([]))
  })

  it.each([
    ['空字串', ''],
    ['全空白', '   '],
  ])('初始 tag 為%s時不帶 tag 參數', async (_label, tag) => {
    const { state, unmount } = mountPublicNoteList({ tag })
    await flushPromises()

    expect(state.queryParams.tag).toBeUndefined()
    expect(mocks.publicList.mock.calls[0]?.[0]).not.toHaveProperty('tag', expect.anything())
    unmount()
  })

  it('初始 tag 會 trim 後送出', async () => {
    const { state, unmount } = mountPublicNoteList({ tag: '  讀書 ' })
    await flushPromises()

    expect(state.queryParams.tag).toBe('讀書')
    expect(mocks.publicList).toHaveBeenCalledWith(expect.objectContaining({ tag: '讀書' }))
    unmount()
  })

  it('掛載後使用公開 endpoint 與預設分頁條件載入', async () => {
    const note = createPublicNoteListRead()
    mocks.publicList.mockResolvedValueOnce(createPublicNoteListResponse([note]))
    const { state, unmount } = mountPublicNoteList()
    await flushPromises()

    expect(mocks.publicList).toHaveBeenCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
    })
    expect(state.notes.value).toEqual([note])
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('搜尋與換頁只更新公開查詢，不暴露私人 delete', async () => {
    const { state, unmount } = mountPublicNoteList()
    await flushPromises()
    mocks.publicList.mockClear()
    state.queryParams.page = 4
    state.queryParams.keyword = '公開內容'

    state.handleSearch()
    await flushPromises()
    expect(mocks.publicList).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '公開內容',
    })

    state.changePage(2)
    await flushPromises()
    expect(mocks.publicList).toHaveBeenLastCalledWith({
      page: 2,
      per_page: 12,
      keyword: '公開內容',
    })
    expect('handleDelete' in state).toBe(false)
    unmount()
  })

  it('標籤與目前查詢相同時（Enter 後 blur）不重複發請求；標籤改變才重查並回到第 1 頁', async () => {
    const { state, unmount } = mountPublicNoteList()
    await flushPromises()
    mocks.publicList.mockClear()

    state.handleTagFilter(' 讀書 ') // Enter
    state.handleTagFilter(' 讀書 ') // 接著 blur：同一個標籤
    await flushPromises()

    expect(mocks.publicList).toHaveBeenCalledTimes(1)
    expect(mocks.publicList).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      tag: '讀書',
    })

    state.queryParams.page = 3
    state.handleTagFilter('旅遊')
    await flushPromises()
    expect(mocks.publicList).toHaveBeenCalledTimes(2)
    expect(mocks.publicList).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, tag: '旅遊' }),
    )
    unmount()
  })

  it('沒有標籤時對空白輸入 blur 不發請求', async () => {
    const { state, unmount } = mountPublicNoteList()
    await flushPromises()
    mocks.publicList.mockClear()

    state.handleTagFilter('   ')
    await flushPromises()

    expect(mocks.publicList).not.toHaveBeenCalled()
    unmount()
  })
})
