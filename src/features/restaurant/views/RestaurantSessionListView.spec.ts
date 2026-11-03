import { mount, RouterLinkStub } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { customerDinner, customerSession } from '../test/customerMenuFixtures'
import { oneCart } from '../test/cartFixtures'
import type { UseRestaurantSessionsReturn } from '../composables/useRestaurantSessions'
import RestaurantSessionListView from './RestaurantSessionListView.vue'

const mocks = vi.hoisted(() => ({
  useSessions: vi.fn(),
  useCarts: vi.fn(),
  fetchData: vi.fn(),
  changePage: vi.fn(),
}))
vi.mock('../composables/useRestaurantSessions', () => ({
  useRestaurantSessions: mocks.useSessions,
}))
vi.mock('../composables/useMyCarts', () => ({ useMyCarts: mocks.useCarts }))
vi.mock('../composables/useNowTicker', () => ({
  useNowTicker: () => ({ now: ref(Date.parse('2026-11-04T02:00:00Z')) }),
}))

function createState(): UseRestaurantSessionsReturn {
  return {
    sessions: ref([customerSession, customerDinner]),
    total: ref(2),
    isLoading: ref(false),
    loadError: ref(false),
    queryParams: reactive({ page: 1, per_page: 20 }),
    fetchData: mocks.fetchData,
    changePage: mocks.changePage,
  }
}
function mountView(): ReturnType<typeof mount> {
  return mount(RestaurantSessionListView, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        BasePageHeader: { props: ['title'], template: '<h1>{{ title }}</h1>' },
        BaseLoading: { props: ['active'], template: '<div v-if="active">載入中</div>' },
        BaseEmptyState: { props: ['title'], template: '<p>{{ title }}</p>' },
        BaseLoadError: {
          emits: ['retry'],
          template: '<button @click="$emit(\'retry\')">重新載入</button>',
        },
        BasePagination: {
          props: ['total', 'pageSize', 'currentPage'],
          emits: ['change'],
          template: '<button @click="$emit(\'change\', 2)">第 2 頁</button>',
        },
      },
    },
  })
}
let data: UseRestaurantSessionsReturn
beforeEach(() => {
  vi.clearAllMocks()
  data = createState()
  mocks.useSessions.mockReturnValue(data)
  mocks.useCarts.mockReturnValue({ data: ref(null), loadError: ref(false) })
})

describe('RestaurantSessionListView', () => {
  it('只在有購物車的餐次顯示標示（M16）', () => {
    mocks.useCarts.mockReturnValue({ data: ref(oneCart), loadError: ref(false) })
    const links = mountView().findAllComponents(RouterLinkStub)
    expect(links[0]!.text()).toContain('購物車 2 份．剩 20:00')
    expect(links[1]!.text()).not.toContain('購物車')
  })
  it('依後端順序顯示餐次並連至各自菜單（L3、L5）', () => {
    const wrapper = mountView()
    const links = wrapper.findAllComponents(RouterLinkStub)
    expect(links.map((link) => link.props('to'))).toEqual([
      { name: 'restaurant-session-menu', params: { id: 18 } },
      { name: 'restaurant-session-menu', params: { id: 19 } },
    ])
    expect(links[0]!.text()).toContain('午餐')
    expect(links[1]!.text()).toContain('晚餐')
    expect(wrapper.text()).not.toContain('第 2 頁')
  })
  it('空列表顯示指定文字（L4）', () => {
    data.sessions.value = []
    expect(mountView().text()).toContain('目前沒有開放訂購的餐次')
  })
  it('載入錯誤時提供重試，不顯示空狀態（L11）', async () => {
    data.sessions.value = []
    data.loadError.value = true
    const wrapper = mountView()
    expect(wrapper.text()).not.toContain('目前沒有開放訂購的餐次')
    await wrapper.get('button').trigger('click')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
  })
  it('多於一頁顯示分頁並切到第 2 頁（L12）', async () => {
    data.total.value = 21
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    expect(mocks.changePage).toHaveBeenCalledExactlyOnceWith(2)
  })
  it('載入中不顯示空狀態或分頁', () => {
    data.isLoading.value = true
    data.sessions.value = []
    data.total.value = 21
    const wrapper = mountView()
    expect(wrapper.text()).toContain('載入中')
    expect(wrapper.text()).not.toContain('目前沒有開放訂購的餐次')
    expect(wrapper.text()).not.toContain('第 2 頁')
  })
})
