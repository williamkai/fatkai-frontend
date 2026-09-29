import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BasePaginationStub, createTableColumnStub, SlotStub } from '../test/componentStubs'
import { createAdminNoteListItem } from '../test/fixtures'
import AdminNoteReviewQueue from './AdminNoteReviewQueue.vue'

const mocks = vi.hoisted(() => ({
  approveNote: vi.fn(),
  closeDetail: vi.fn(),
  openDetail: vi.fn(),
  changePage: vi.fn(),
  createState: vi.fn(),
  rejectNote: vi.fn(),
}))

vi.mock('../composables/useAdminNoteReview', () => ({
  useAdminNoteReview: () => mocks.createState(),
}))

function setState(
  note = createAdminNoteListItem(),
  isReviewing = false,
): ReturnType<typeof createAdminNoteListItem> {
  mocks.createState.mockReturnValue({
    approveNote: mocks.approveNote,
    changePage: mocks.changePage,
    closeDetail: mocks.closeDetail,
    detail: ref(null),
    isDetailVisible: ref(false),
    isLoading: ref(false),
    isLoadingDetail: ref(false),
    openDetail: mocks.openDetail,
    isReviewing: ref(isReviewing),
    list: ref([note]),
    queryParams: reactive({ page: 1, per_page: 20 }),
    rejectNote: mocks.rejectNote,
    total: ref(1),
  })
  return note
}

function mountView(note = createAdminNoteListItem()): ReturnType<typeof mount> {
  return mount(AdminNoteReviewQueue, {
    global: {
      stubs: {
        BaseEmptyState: true,
        BaseLoading: true,
        BasePagination: BasePaginationStub,
        AdminNoteReviewDetailDialog: true,
        ElIcon: true,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(note),
      },
    },
  })
}

describe('AdminNoteReviewQueue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('呈現申請者、標題、標籤與內容摘要', () => {
    const note = setState()
    const wrapper = mountView(note)

    expect(wrapper.text()).toContain('申請者暱稱')
    expect(wrapper.text()).toContain('user_id: 42')
    expect(wrapper.text()).toContain('申請公開的筆記')
    expect(wrapper.text()).toContain('這是一篇申請公開的筆記內容摘要')
    expect(wrapper.text()).toContain('#筆記')
  })

  it('核准與駁回按鈕委派 composable', async () => {
    const note = setState()
    const wrapper = mountView(note)

    await wrapper.get('button[aria-label="核准《申請公開的筆記》公開"]').trigger('click')
    await wrapper.get('button[aria-label="駁回《申請公開的筆記》的公開申請"]').trigger('click')

    expect(mocks.approveNote).toHaveBeenCalledWith(1)
    expect(mocks.rejectNote).toHaveBeenCalledWith(1)
  })

  it('審核進行中時操作按鈕停用', () => {
    const note = setState(createAdminNoteListItem(), true)
    const wrapper = mountView(note)

    expect(
      wrapper.get('button[aria-label="核准《申請公開的筆記》公開"]').attributes('disabled'),
    ).toBeDefined()
    expect(
      wrapper.get('button[aria-label="駁回《申請公開的筆記》的公開申請"]').attributes('disabled'),
    ).toBeDefined()
  })

  it('分頁轉送 composable', async () => {
    setState()
    const wrapper = mountView()

    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('「查看全文」按鈕委派 composable 開啟全文對話框', async () => {
    setState()
    const wrapper = mountView()

    await wrapper.get('button[aria-label="查看《申請公開的筆記》全文"]').trigger('click')

    expect(mocks.openDetail).toHaveBeenCalledWith(1)
  })
})
