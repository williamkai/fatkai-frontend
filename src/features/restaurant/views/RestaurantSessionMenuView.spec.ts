import { mount, RouterLinkStub } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { customerMenu } from '../test/customerMenuFixtures'
import { emptyCarts } from '../test/cartFixtures'
import type { CustomerMealSessionMenuRead } from '../types'
import type { UseRestaurantSessionMenuReturn } from '../composables/useRestaurantSessionMenu'
import RestaurantSessionMenuView from './RestaurantSessionMenuView.vue'

const mocks = vi.hoisted(() => ({
  useMenu: vi.fn(),
  useCart: vi.fn(),
  fetchData: vi.fn(),
  reload: vi.fn(),
  setQuantity: vi.fn(),
  fetchCarts: vi.fn(),
}))
vi.mock('../composables/useRestaurantSessionMenu', () => ({
  useRestaurantSessionMenu: mocks.useMenu,
}))
vi.mock('../composables/useRestaurantSessionCart', () => ({
  useRestaurantSessionCart: mocks.useCart,
}))
vi.mock('../composables/useNowTicker', () => ({
  useNowTicker: () => ({ now: ref(Date.parse('2026-11-04T02:00:00Z')) }),
}))
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, useRoute: () => ({ params: { id: '18' } }) }
})

function createState(): UseRestaurantSessionMenuReturn {
  return {
    menu: ref<CustomerMealSessionMenuRead | null>(customerMenu),
    isLoading: ref(false),
    notFound: ref(false),
    loadError: ref(false),
    fetchData: mocks.fetchData,
    reload: mocks.reload,
  }
}
function mountView(): ReturnType<typeof mount> {
  return mount(RestaurantSessionMenuView, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        ElAlert: { props: ['title', 'closable'], template: '<div role="alert">{{ title }}</div>' },
        ElImage: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
        ElButton: {
          props: ['disabled'],
          emits: ['click'],
          template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        ElInputNumber: { props: ['modelValue'], template: '<div>{{ modelValue }}</div>' },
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
  mocks.useCart.mockReturnValue({
    data: ref(emptyCarts),
    cart: computed(() => null),
    isLoading: ref(false),
    isSubmitting: ref(false),
    loadError: ref(false),
    expired: ref(false),
    fetchData: mocks.fetchCarts,
    setQuantity: mocks.setQuantity,
  })
})

describe('RestaurantSessionMenuView', () => {
  it('呈現餐次資訊與伺服器順序的菜色，提供加入按鈕（M2）', () => {
    const wrapper = mountView()
    expect(wrapper.text()).toContain('11月4日 (週三) 午餐')
    expect(wrapper.findAll('article').map((card) => card.get('h3').text())).toEqual([
      '香煎雞腿',
      '蔬菜餐',
      '停止供應的菜',
    ])
    expect(wrapper.text()).toContain('已停止供應')
    expect(wrapper.text()).toContain('加入')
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
  it('台數已滿時顯示我的購物車連結並停用加入（M9）', () => {
    mocks.useCart.mockReturnValue({
      data: ref({ ...emptyCarts, active_cart_count: 3 }),
      cart: computed(() => null),
      isLoading: ref(false),
      isSubmitting: ref(false),
      loadError: ref(false),
      expired: ref(false),
      fetchData: mocks.fetchCarts,
      setQuantity: mocks.setQuantity,
    })
    const wrapper = mountView()
    expect(wrapper.text()).toContain('你已有 3 台保留中的購物車（上限 3 台）')
    expect(
      wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to')),
    ).toContainEqual({ name: 'restaurant-carts' })
    expect(
      wrapper
        .findAll('button')
        .filter((button) => button.text() === '加入')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
  })
  it('購物車讀取失敗時顯示重試並停用加入', async () => {
    mocks.useCart.mockReturnValue({
      data: ref(null),
      cart: computed(() => null),
      isLoading: ref(false),
      isSubmitting: ref(false),
      loadError: ref(true),
      expired: ref(false),
      fetchData: mocks.fetchCarts,
      setQuantity: mocks.setQuantity,
    })
    const wrapper = mountView()
    expect(wrapper.text()).toContain('讀取購物車失敗')
    expect(
      wrapper
        .findAll('button')
        .filter((button) => button.text() === '加入')
        .every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '重試')!
      .trigger('click')
    expect(mocks.fetchCarts).toHaveBeenCalledOnce()
  })
  it('載入中隱藏過時的內容', () => {
    data.isLoading.value = true
    const wrapper = mountView()
    expect(wrapper.text()).toContain('載入中')
    expect(wrapper.findAll('article')).toHaveLength(0)
  })
})
