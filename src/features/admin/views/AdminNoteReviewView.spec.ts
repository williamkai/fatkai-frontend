import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BasePaginationStub, createTableColumnStub, SlotStub } from '../test/componentStubs'
import { createAdminNotePending } from '../test/fixtures'
import AdminNoteReviewView from './AdminNoteReviewView.vue'

const mocks = vi.hoisted(() => ({
  approveNote: vi.fn(),
  changePage: vi.fn(),
  createState: vi.fn(),
  rejectNote: vi.fn(),
}))

vi.mock('../composables/useAdminNoteReview', () => ({
  useAdminNoteReview: () => mocks.createState(),
}))

function setState(
  note = createAdminNotePending(),
  isReviewing = false,
): ReturnType<typeof createAdminNotePending> {
  mocks.createState.mockReturnValue({
    approveNote: mocks.approveNote,
    changePage: mocks.changePage,
    isLoading: ref(false),
    isReviewing: ref(isReviewing),
    list: ref([note]),
    queryParams: reactive({ page: 1, per_page: 20 }),
    rejectNote: mocks.rejectNote,
    total: ref(1),
  })
  return note
}

function mountView(note = createAdminNotePending()): ReturnType<typeof mount> {
  return mount(AdminNoteReviewView, {
    global: {
      stubs: {
        BaseEmptyState: true,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: BasePaginationStub,
        ElIcon: true,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(note),
      },
    },
  })
}

describe('AdminNoteReviewView', () => {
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
    const note = setState(createAdminNotePending(), true)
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
})
