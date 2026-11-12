import { flushPromises, mount, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { createPinia } from 'pinia'
import { ElInputNumber, ElMessage } from 'element-plus'
import { useShopCartStore } from '../stores/shopCart'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import ShopProductGallery from '../components/ShopProductGallery.vue'
import type { UseShopProductDetailReturn } from '../composables/useShopProductDetail'
import type { ProductPublicRead } from '../types'
import { createProduct } from '../test/fixtures'
import ShopProductDetailView from './ShopProductDetailView.vue'

const mocks = vi.hoisted(() => ({ useShopProductDetail: vi.fn() }))
vi.mock('../composables/useShopProductDetail', () => ({
  useShopProductDetail: mocks.useShopProductDetail,
}))

function createState(): UseShopProductDetailReturn {
  const product = ref<ProductPublicRead | null>(createProduct())
  const selectedVariantId = ref<number | null>(10)
  return {
    product,
    selectedVariantId,
    quantity: ref(1),
    selectedVariant: computed(
      () =>
        product.value?.variants.find((variant) => variant.id === selectedVariantId.value) ?? null,
    ),
    isLoading: ref(false),
    loadError: ref(false),
    isNotFound: ref(false),
    fetchProduct: vi.fn(async (): Promise<void> => undefined),
  }
}

function mountView(state: UseShopProductDetailReturn): VueWrapper {
  mocks.useShopProductDetail.mockReturnValue(state)
  return mount(ShopProductDetailView, {
    global: {
      components: { ElInputNumber },
      plugins: [createPinia()],
      stubs: {
        ShopCartShell: { template: '<div><slot /></div>' },
        RouterLink: RouterLinkStub,
        ShopProductGallery: true,
        BaseLoading: true,
      },
    },
  })
}

describe('ShopProductDetailView', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('顯示商品、分類與圖片，規格切換更新價格並依指定數量加入購物車', async (): Promise<void> => {
    const state = createState()
    const wrapper = mountView(state)
    expect(wrapper.get('h1').text()).toBe('棒球帽')
    expect(wrapper.text()).toContain('配件')
    expect(wrapper.getComponent(ShopProductGallery).props('images')).toEqual(
      state.product.value?.images,
    )
    expect(wrapper.get('p[aria-live="polite"]').text()).toBe('NT$ 1,390')
    await wrapper.findAll('input[type="radio"]')[1]!.setValue()
    expect(state.selectedVariantId.value).toBe(11)
    expect(wrapper.get('p[aria-live="polite"]').text()).toBe('NT$ 1,490')
    const success = vi
      .spyOn(ElMessage, 'success')
      .mockImplementation(() => ({ close: (): void => undefined }))
    wrapper.getComponent(ElInputNumber).vm.$emit('update:modelValue', 4)
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '加入購物車')!
      .trigger('click')
    expect(useShopCartStore().items).toEqual([{ variantId: 11, quantity: 4 }])
    expect(success).toHaveBeenCalledOnce()
    wrapper.getComponent(ElInputNumber).vm.$emit('update:modelValue', undefined)
    await flushPromises()
    expect(state.quantity.value).toBe(1)
    success.mockRestore()
    wrapper.unmount()
  })

  it('描述保留換行並以純文字呈現，HTML 不會建立 DOM', (): void => {
    const state = createState()
    const description = '<img src=x onerror=alert(1)>\n第二行'
    state.product.value = createProduct({ description })
    const wrapper = mountView(state)
    const paragraph = wrapper.get('p.whitespace-pre-wrap')
    expect(paragraph.element.textContent).toBe(description)
    expect(paragraph.find('img').exists()).toBe(false)
  })

  it('找不到商品時提供友善訊息與返回公開目錄的連結', (): void => {
    const state = createState()
    state.product.value = null
    state.isNotFound.value = true
    const wrapper = mountView(state)
    expect(wrapper.getComponent(BaseEmptyState).props('title')).toBe('找不到此商品')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({ name: 'ShopProductList' })
    expect(wrapper.findComponent(BaseLoadError).exists()).toBe(false)
  })

  it('一般錯誤顯示重試，不顯示商品不存在', async (): Promise<void> => {
    const state = createState()
    state.product.value = null
    state.loadError.value = true
    const wrapper = mountView(state)
    expect(wrapper.findComponent(BaseEmptyState).exists()).toBe(false)
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    expect(state.fetchProduct).toHaveBeenCalledOnce()
  })

  it('載入中隱藏前一商品與錯誤狀態', (): void => {
    const state = createState()
    state.isLoading.value = true
    state.isNotFound.value = true
    const wrapper = mountView(state)
    expect(wrapper.getComponent(BaseLoading).props('active')).toBe(true)
    expect(wrapper.find('article').exists()).toBe(false)
    expect(wrapper.findComponent(BaseEmptyState).exists()).toBe(false)
  })
})
