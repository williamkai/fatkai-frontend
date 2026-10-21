import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseDateInviteListReturn } from '../composables/useDateInviteList'
import type { InviteListItem } from '../types'
import DateInviteListView from './DateInviteListView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  useDateInviteList: vi.fn(),
}))

vi.mock('../composables/useDateInviteList', () => ({
  useDateInviteList: mocks.useDateInviteList,
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('div', { ...attrs, 'data-test': 'invite-card' }, slots.default?.())
  },
})

const BaseCardActionsStub = defineComponent({
  name: 'BaseCardActions',
  props: {
    showEdit: { type: Boolean, default: true },
    showDelete: { type: Boolean, default: true },
  },
  emits: ['edit', 'delete'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        props.showEdit
          ? h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit')
          : null,
        props.showDelete
          ? h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete')
          : null,
      ])
  },
})

const PaginationStub = defineComponent({
  name: 'BasePagination',
  props: { total: { type: Number, required: true } },
  emits: ['change'],
  setup(props, { emit }) {
    return () =>
      props.total > 0
        ? h('button', { 'data-test': 'page', onClick: () => emit('change') }, 'page')
        : null
  },
})

function createInvite(overrides: Partial<InviteListItem> = {}): InviteListItem {
  return {
    id: 1,
    title: '週末約會',
    status: 'open',
    available_start_at: '2026-10-10T00:00:00Z',
    available_end_at: '2026-10-12T23:59:59Z',
    expires_at: '2026-10-09T23:59:59Z',
    finalized_date: null,
    finalized_period: null,
    style: 'normal',
    created_at: '2026-09-01T00:00:00Z',
    ...overrides,
  }
}

function createState(): UseDateInviteListReturn {
  return {
    list: ref([]),
    total: ref(0),
    queryParams: { page: 1, per_page: 20 },
    isLoading: ref(false),
    loadError: ref(false),
    fetchData: vi.fn(async (): Promise<void> => undefined),
    handleSearch: vi.fn(),
    changePage: vi.fn(),
    handleDelete: vi.fn(async (): Promise<boolean> => true),
  }
}

function mountView(state: UseDateInviteListReturn): VueWrapper {
  mocks.useDateInviteList.mockReturnValue(state)
  return mount(DateInviteListView, {
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        BaseCardActions: BaseCardActionsStub,
        BaseEmptyState: defineComponent({ template: '<div data-test="empty">empty</div>' }),
        BaseLoading: true,
        BasePagination: PaginationStub,
        ElIcon: true,
        ElTag: true,
        'i-ep-plus': true,
      },
    },
  })
}

describe('DateInviteListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('沒有資料時顯示空狀態，點擊建立按鈕導向新增頁', async () => {
    const state = createState()
    const wrapper = mountView(state)

    expect(wrapper.find('[data-test="empty"]').exists()).toBe(true)

    await wrapper.get('[aria-label="建立約會邀請"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'DateInviteCreate' })
  })

  it('有資料時顯示卡片清單，點擊卡片導向詳情頁', async () => {
    const state = createState()
    state.list.value = [createInvite({ id: 7, title: '海邊約會' })]
    state.total.value = 1
    const wrapper = mountView(state)

    expect(wrapper.find('[data-test="empty"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('海邊約會')

    await wrapper.get('[data-test="invite-card"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'DateInviteDetail', params: { id: 7 } })
  })

  it('UTC 前一日的時間在卡片顯示為台北曆日', () => {
    const state = createState()
    state.list.value = [
      createInvite({
        available_start_at: '2026-10-09T16:00:00Z',
        available_end_at: '2026-10-12T15:59:59Z',
      }),
    ]
    const wrapper = mountView(state)

    expect(wrapper.get('[data-test="invite-card"]').text()).toContain('2026-10-10 ~ 2026-10-12')
  })

  it('卡片本身即可點入編輯瀏覽，不重複顯示編輯按鈕', async () => {
    const state = createState()
    state.list.value = [createInvite({ id: 7, title: '海邊約會' })]
    state.total.value = 1
    const wrapper = mountView(state)

    expect(wrapper.find('[data-test="edit"]').exists()).toBe(false)
  })

  it('點擊卡片上的刪除按鈕呼叫 handleDelete', async () => {
    const state = createState()
    state.list.value = [createInvite({ id: 7, title: '海邊約會' })]
    state.total.value = 1
    const wrapper = mountView(state)

    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(state.handleDelete).toHaveBeenCalledWith(
      7,
      '確定要刪除這個約會邀請嗎？受邀者的連結將立即失效。',
    )
  })

  it('分頁 change 時呼叫 fetchData', async () => {
    const state = createState()
    state.list.value = [createInvite()]
    state.total.value = 30
    const wrapper = mountView(state)

    await wrapper.get('[data-test="page"]').trigger('click')

    expect(state.fetchData).toHaveBeenCalledTimes(1)
  })
})
