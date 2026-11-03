import { mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { customerMenu } from '../test/customerMenuFixtures'
import type { CustomerMealSessionMenuRead } from '../types'
import type { UseRestaurantSessionMenuReturn } from '../composables/useRestaurantSessionMenu'
import RestaurantSessionMenuView from './RestaurantSessionMenuView.vue'

const mocks = vi.hoisted(() => ({ useMenu: vi.fn(), fetchData: vi.fn() }))
vi.mock('../composables/useRestaurantSessionMenu', () => ({
  useRestaurantSessionMenu: mocks.useMenu,
}))

function createState(): UseRestaurantSessionMenuReturn {
  return {
    menu: ref<CustomerMealSessionMenuRead | null>(customerMenu),
    isLoading: ref(false),
    notFound: ref(false),
    loadError: ref(false),
    fetchData: mocks.fetchData,
  }
}
function mountView(): ReturnType<typeof mount> {
  return mount(RestaurantSessionMenuView, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        ElAlert: { props: ['title', 'closable'], template: '<div role="alert">{{ title }}</div>' },
        ElImage: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
        BasePageHeader: { props: ['title'], template: '<h1>{{ title }}</h1>' },
        BaseLoading: { props: ['active'], template: '<div v-if="active">載入中</div>' },
        BaseEmptyState: { props: ['title'], template: '<p>{{ title }}</p>' },
        BaseLoadError: {
          emits: ['retry'],
          template: '<button @click="$emit(\'retry\')">重新載入</button>',
        },
      },
    },
  })
}
let data: ReturnType<typeof createState>
beforeEach(() => {
  vi.clearAllMocks()
  data = createState()
  mocks.useMenu.mockReturnValue(data)
})

describe('RestaurantSessionMenuView', () => {
  it('呈現餐次資訊與伺服器順序的菜色，沒有加入按鈕（L5）', () => {
    const wrapper = mountView()
    expect(wrapper.text()).toContain('11月4日 (週三) 午餐')
    expect(wrapper.findAll('article').map((card) => card.get('h3').text())).toEqual([
      '香煎雞腿',
      '蔬菜餐',
      '停止供應的菜',
    ])
    expect(wrapper.text()).toContain('已停止供應')
    expect(wrapper.text()).not.toContain('加入')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'restaurant-sessions',
    })
  })
  it('已收單或超過截止：以回應的旗標顯示提示，菜色仍顯示（L7、L8）', () => {
    data.menu.value = { ...customerMenu, is_accepting_orders: false }
    const wrapper = mountView()
    expect(wrapper.text()).toContain('本餐次已停止接單')
    expect(wrapper.findAll('article')).toHaveLength(3)
  })
  it('404 只顯示指定訊息及返回列表連結（L9）', () => {
    data.menu.value = null
    data.notFound.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('訂購餐次不存在或未開放')
    const links = wrapper.findAllComponents(RouterLinkStub)
    expect(links[1]!.text()).toBe('回餐次列表')
    expect(links[1]!.props('to')).toEqual({ name: 'restaurant-sessions' })
    expect(wrapper.text()).not.toContain('重新載入')
  })
  it('錯誤時提供重試（L11）', async () => {
    data.menu.value = null
    data.loadError.value = true
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
  })
  it('菜色空陣列顯示空狀態', () => {
    data.menu.value = { ...customerMenu, items: [] }
    const wrapper = mountView()
    expect(wrapper.text()).toContain('目前沒有菜色')
    expect(wrapper.findAll('article')).toHaveLength(0)
  })
  it('載入中隱藏過時的內容', () => {
    data.isLoading.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('載入中')
    expect(wrapper.findAll('article')).toHaveLength(0)
  })
})
