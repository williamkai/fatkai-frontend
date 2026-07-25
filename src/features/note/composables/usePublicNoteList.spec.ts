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

function mountPublicNoteList(): MountedPublicNoteList {
  let captured: UsePublicNoteListReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = usePublicNoteList()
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
})
