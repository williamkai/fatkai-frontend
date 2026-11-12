import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'
import { createPinia } from 'pinia'
import { ElMessage } from 'element-plus'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import ShopVariantDialog from '../components/ShopVariantDialog.vue'
import { useShopCartStore } from '../stores/shopCart'
import ShopProductCard from '../components/ShopProductCard.vue'
import type { UseShopProductListReturn } from '../composables/useShopProductList'
import { createCategory, createProductListItem } from '../test/fixtures'
import ShopProductListView from './ShopProductListView.vue'

const mocks = vi.hoisted(() => ({ useShopProductList: vi.fn() }))
vi.mock('../composables/useShopProductList', () => ({
  useShopProductList: mocks.useShopProductList,
}))

function createState(): UseShopProductListReturn {
  return {
    viewMode: ref('card'),
    setViewMode: vi.fn(),
    isLoading: ref(false),
    loadError: ref(false),
    products: ref([]),
    total: ref(0),
    queryParams: { page: 1, per_page: 12, category_id: undefined },
    fetchProducts: vi.fn(async (): Promise<void> => undefined),
    changePage: vi.fn(),
    categories: ref([createCategory()]),
    isCategoryLoading: ref(false),
    categoryLoadError: ref(false),
    fetchCategories: vi.fn(async (): Promise<void> => undefined),
    handleCategoryFilter: vi.fn(async (): Promise<void> => undefined),
  }
}

function mountView(state: UseShopProductListReturn): VueWrapper {
  mocks.useShopProductList.mockReturnValue(state)
  return mount(ShopProductListView, {
    global: {
      plugins: [createPinia()],
      stubs: {
        ShopCartShell: { template: '<div><slot /></div>' },
        ShopVariantDialog: true,
        BasePagination: true,
        BaseLoading: true,
        RouterLink: RouterLinkStub,
      },
    },
  })
}

describe('ShopProductListView', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('頁首使用 Shop 圖片圖示', (): void => {
    const wrapper = mountView(createState())
    expect(wrapper.get('h1').text()).toBe('商品目錄')
    expect(wrapper.get('header img').attributes('src')).toBe('/images/shop/supermarket.png')
  })

  it('載入時不顯示空清單、錯誤或舊商品', (): void => {
    const state = createState()
    state.isLoading.value = true
    state.products.value = [createProductListItem()]
    const wrapper = mountView(state)
    expect(wrapper.getComponent(BaseLoading).props('active')).toBe(true)
    expect(wrapper.findComponent(BaseEmptyState).exists()).toBe(false)
    expect(wrapper.findComponent(BaseLoadError).exists()).toBe(false)
    expect(wrapper.findComponent(ShopProductCard).exists()).toBe(false)
  })

  it('空清單顯示商品空狀態且無分頁', (): void => {
    const wrapper = mountView(createState())
    expect(wrapper.getComponent(BaseEmptyState).props('title')).toBe('目前沒有商品')
    expect(wrapper.findComponent(BasePagination).exists()).toBe(false)
  })

  it('載入錯誤優先於空狀態，重試交回 composable', async (): Promise<void> => {
    const state = createState()
    state.loadError.value = true
    const wrapper = mountView(state)
    expect(wrapper.findComponent(BaseEmptyState).exists()).toBe(false)
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    expect(state.fetchProducts).toHaveBeenCalledOnce()
  })

  it('分類與分頁操作交回 composable，商品卡片連到公開詳情', async (): Promise<void> => {
    const state = createState()
    state.products.value = [createProductListItem()]
    state.total.value = 13
    state.queryParams.category_id = 3
    const wrapper = mountView(state)
    const chips = wrapper.get('section[aria-label="商品分類"]').findAll('button')
    expect(chips[1]!.attributes('aria-pressed')).toBe('true')
    await chips[0]!.trigger('click')
    await chips[1]!.trigger('click')
    expect(state.handleCategoryFilter).toHaveBeenNthCalledWith(1, '')
    expect(state.handleCategoryFilter).toHaveBeenNthCalledWith(2, '3')
    expect(wrapper.getComponent(ShopProductCard).props('product').id).toBe(5)
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'ShopProductDetail',
      params: { id: 5 },
    })
    wrapper.getComponent(BasePagination).vm.$emit('change', 2)
    await flushPromises()
    expect(state.changePage).toHaveBeenCalledWith(2)
    expect(wrapper.getComponent(BasePagination).props('pageSize')).toBe(12)
  })

  it('卡片／列表切換交給 composable，加入商品開啟規格選擇並確認', async (): Promise<void> => {
    const success = vi
      .spyOn(ElMessage, 'success')
      .mockImplementation(() => ({ close: (): void => undefined }))
    const state = createState()
    state.products.value = [createProductListItem()]
    state.viewMode.value = 'list'
    const wrapper = mountView(state)
    expect(wrapper.getComponent(ShopProductCard).props('mode')).toBe('list')
    await wrapper.get('[aria-label="商品檢視模式"]').findAll('button')[0]!.trigger('click')
    expect(state.setViewMode).toHaveBeenCalledWith('card')
    wrapper.getComponent(ShopProductCard).vm.$emit('add', state.products.value[0])
    await flushPromises()
    const dialog = wrapper.getComponent(ShopVariantDialog)
    expect(dialog.props('visible')).toBe(true)
    dialog.vm.$emit('update:selectedVariantId', 11)
    dialog.vm.$emit('update:quantity', 3)
    await flushPromises()
    dialog.vm.$emit('confirm')
    await flushPromises()
    expect(useShopCartStore().items).toEqual([{ variantId: 11, quantity: 3 }])
    expect(success).toHaveBeenCalledOnce()
    success.mockRestore()
    wrapper.unmount()
  })

  it('分類載入錯誤可獨立重試，商品仍顯示', async (): Promise<void> => {
    const state = createState()
    state.categoryLoadError.value = true
    state.products.value = [createProductListItem()]
    const wrapper = mountView(state)
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    expect(state.fetchCategories).toHaveBeenCalledOnce()
    expect(wrapper.findComponent(ShopProductCard).exists()).toBe(true)
  })
})
