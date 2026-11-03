import { mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyCarts, twoCarts } from '../test/cartFixtures'
import RestaurantCartsView from './RestaurantCartsView.vue'

const mocks = vi.hoisted(() => ({ useCarts: vi.fn(), fetch: vi.fn() }))
vi.mock('../composables/useMyCarts', () => ({ useMyCarts: mocks.useCarts }))
vi.mock('../composables/useNowTicker', () => ({
  useNowTicker: () => ({ now: ref(Date.parse('2026-11-04T02:00:00Z')) }),
}))
function setup(): ReturnType<typeof mount> {
  return mount(RestaurantCartsView, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        BasePageHeader: { props: ['title'], template: '<h1>{{ title }}</h1>' },
        BaseLoading: { props: ['active'], template: '<p v-if="active">讀取中</p>' },
        BaseLoadError: {
          emits: ['retry'],
          template: '<button @click="$emit(\'retry\')">重試</button>',
        },
        BaseEmptyState: { props: ['title'], template: '<p>{{ title }}</p>' },
      },
    },
  })
}
let data = ref<typeof twoCarts | null>(twoCarts)
let loading = ref(false)
let error = ref(false)
beforeEach(() => {
  vi.clearAllMocks()
  data = ref(twoCarts)
  loading = ref(false)
  error = ref(false)
  mocks.useCarts.mockReturnValue({
    data,
    isLoading: loading,
    loadError: error,
    fetchData: mocks.fetch,
  })
})
describe('RestaurantCartsView', () => {
  it('依後端順序顯示總量與各餐次（M14）', () => {
    const wrapper = setup()
    expect(wrapper.text()).toContain('購物車 2／3 台．份數 4／10 份')
    expect(wrapper.findAll('article').map((item) => item.text())).toEqual([
      expect.stringContaining('午餐'),
      expect.stringContaining('晚餐'),
    ])
  })
  it('沒有購物車時顯示空狀態（M15）', () => {
    data.value = emptyCarts
    expect(setup().text()).toContain('目前沒有保留中的購物車')
  })
  it('讀取失敗時可重試', async () => {
    error.value = true
    const wrapper = setup()
    await wrapper.get('button').trigger('click')
    expect(mocks.fetch).toHaveBeenCalledOnce()
  })
  it('讀取中顯示 loading', () => {
    loading.value = true
    expect(setup().text()).toContain('讀取中')
  })
})
