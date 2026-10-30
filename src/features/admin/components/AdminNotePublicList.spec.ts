import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BasePaginationStub, createTableColumnStub, SlotStub } from '../test/componentStubs'
import { createAdminNoteListItem } from '../test/fixtures'
import AdminNotePublicList from './AdminNotePublicList.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
  handleSearch: vi.fn(),
  takeDownNote: vi.fn(),
}))

vi.mock('../composables/useAdminNotePublic', () => ({
  useAdminNotePublic: () => mocks.createState(),
}))

const ToolbarStub = defineComponent({
  emits: ['search', 'update:keyword'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'search',
        onClick: () => emit('search'),
      })
  },
})

function setState(
  note = createAdminNoteListItem(),
  isTakingDown = false,
): ReturnType<typeof createAdminNoteListItem> {
  mocks.createState.mockReturnValue({
    changePage: mocks.changePage,
    handleSearch: mocks.handleSearch,
    isLoading: ref(false),
    isTakingDown: ref(isTakingDown),
    list: ref([note]),
    queryParams: reactive({ keyword: '', page: 1, per_page: 20 }),
    takeDownNote: mocks.takeDownNote,
    takingDownNoteId: ref(isTakingDown ? note.id : null),
    total: ref(1),
  })
  return note
}

function mountView(note = createAdminNoteListItem()): ReturnType<typeof mount> {
  return mount(AdminNotePublicList, {
    global: {
      stubs: {
        BaseEmptyState: true,
        BaseListToolbar: ToolbarStub,
        BaseLoading: true,
        BasePagination: BasePaginationStub,
        ElIcon: true,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(note),
      },
    },
  })
}

describe('AdminNotePublicList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('呈現作者、標題、標籤與內容摘要', () => {
    const note = setState()
    const wrapper = mountView(note)

    expect(wrapper.text()).toContain('申請者暱稱')
    expect(wrapper.text()).toContain('user_id: 42')
    expect(wrapper.text()).toContain('申請公開的筆記')
    expect(wrapper.text()).toContain('這是一篇申請公開的筆記內容摘要')
    expect(wrapper.text()).toContain('#筆記')
  })

  it('更新日期以台北曆日顯示（UTC 16:00 已是台北隔天）', () => {
    const note = setState(createAdminNoteListItem({ updated_at: '2026-07-25T16:30:00Z' }))
    const wrapper = mountView(note)

    expect(wrapper.text()).toContain('2026-07-26')
    expect(wrapper.text()).not.toContain('2026-07-25')
  })

  it('搜尋轉送 composable', async () => {
    setState()
    const wrapper = mountView()

    await wrapper.get('[data-test="search"]').trigger('click')

    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
  })

  it('下架按鈕委派 composable', async () => {
    const note = setState()
    const wrapper = mountView(note)

    await wrapper.get('button[aria-label="下架《申請公開的筆記》"]').trigger('click')

    expect(mocks.takeDownNote).toHaveBeenCalledWith(1)
  })

  it('下架進行中時操作按鈕停用', () => {
    const note = setState(createAdminNoteListItem(), true)
    const wrapper = mountView(note)

    expect(
      wrapper.get('button[aria-label="下架《申請公開的筆記》"]').attributes('disabled'),
    ).toBeDefined()
  })

  it('分頁轉送 composable', async () => {
    setState()
    const wrapper = mountView()

    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })
})
