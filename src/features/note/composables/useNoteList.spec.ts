import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createNoteListRead, createNoteListResponse } from '../test/fixtures'
import { useNoteList, type UseNoteListReturn } from './useNoteList'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  delete: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  noteAPI: {
    delete: mocks.delete,
    list: mocks.list,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

interface MountedNoteList {
  state: UseNoteListReturn
  unmount: () => void
}

function mountNoteList(): MountedNoteList {
  let captured: UseNoteListReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useNoteList({ fetchListOnMount: true })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Note list was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useNoteList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.list.mockResolvedValue(createNoteListResponse([]))
  })

  it('預設不自動載入，明確開啟時才以預設條件抓私人列表', async () => {
    useNoteList()
    expect(mocks.list).not.toHaveBeenCalled()

    const note = createNoteListRead()
    mocks.list.mockResolvedValueOnce(createNoteListResponse([note]))
    const { state, unmount } = mountNoteList()
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
    })
    expect(state.notes.value).toEqual([note])
    expect(state.total.value).toBe(1)
    unmount()
  })

  it('搜尋重設頁碼，換頁保留 keyword 並重新取得列表', async () => {
    const state = useNoteList()
    state.queryParams.page = 3
    state.queryParams.keyword = '靈感'

    state.handleSearch()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '靈感',
    })

    state.changePage(2)
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 2,
      per_page: 12,
      keyword: '靈感',
    })
  })

  it('標籤篩選重設頁碼並帶入 tag 條件（L-CS-17）', async () => {
    const state = useNoteList()
    state.queryParams.page = 3

    state.handleTagFilter('讀書筆記')
    await flushPromises()

    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      tag: '讀書筆記',
    })
  })

  it('可見性篩選重設頁碼並帶入 visibility 條件', async () => {
    const state = useNoteList()
    state.queryParams.page = 3

    state.handleVisibilityFilter('pending')
    await flushPromises()

    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      visibility: 'pending',
    })
  })

  it('可見性篩選選擇「全部」時不帶 visibility 條件', async () => {
    const state = useNoteList()
    state.handleVisibilityFilter('public')
    await flushPromises()

    state.handleVisibilityFilter(undefined)
    await flushPromises()

    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      visibility: undefined,
    })
  })

  it('標籤篩選輸入空白字串時正規化為 undefined，避免後端 min_length=1 的 422', async () => {
    const state = useNoteList()
    state.handleTagFilter('讀書筆記')
    await flushPromises()

    state.handleTagFilter('   ')
    await flushPromises()

    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      tag: undefined,
    })
  })

  it('L-051：標籤與目前查詢相同（Enter 後 blur）時不重複發請求', async () => {
    const state = useNoteList()

    state.handleTagFilter('讀書筆記') // Enter
    state.handleTagFilter('讀書筆記') // blur
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledTimes(1)
  })

  it('刪除使用含標題的確認文案，成功後刷新列表', async () => {
    const note = createNoteListRead({ id: 9, title: '不可恢復的筆記' })
    const state = useNoteList()

    state.handleDelete(note)
    await flushPromises()

    expect(mocks.confirm).toHaveBeenCalledWith(
      '確定要刪除「不可恢復的筆記」嗎？',
      '警告',
      expect.objectContaining({
        confirmButtonText: '刪除',
      }),
    )
    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(mocks.success).toHaveBeenCalledWith('刪除成功')
    expect(mocks.list).toHaveBeenCalledTimes(1)
  })

  it.each(['cancel', 'close'])('刪除對話框以 %s 結束時不打 API、不顯示失敗', async (reason) => {
    mocks.confirm.mockRejectedValueOnce(reason)
    const state = useNoteList()

    state.handleDelete(createNoteListRead())
    await flushPromises()

    expect(mocks.delete).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('刪除 API 失敗時使用 Note 專屬 fallback 且不刷新', async () => {
    const error = new Error('Delete unavailable')
    mocks.delete.mockRejectedValueOnce(error)
    const state = useNoteList()

    state.handleDelete(createNoteListRead())
    await flushPromises()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除失敗，請稍後再試')
    expect(mocks.list).not.toHaveBeenCalled()
  })
})
