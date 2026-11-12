import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { ElInputNumber } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import { useShopCartStore } from '../stores/shopCart'
import { createCartVariant, createResponse } from '../test/fixtures'
import ShopCartView from './ShopCartView.vue'

const mocks = vi.hoisted(() => ({ variants: vi.fn(), confirm: vi.fn() }))
vi.mock('../api', () => ({ shopProductAPI: { getVariants: mocks.variants } }))
vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return { ...actual, ElMessageBox: { ...actual.ElMessageBox, confirm: mocks.confirm } }
})
enableAutoUnmount(afterEach)
let pinia: Pinia
beforeEach((): void => {
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  mocks.variants.mockResolvedValue(createResponse([createCartVariant()]))
})
afterEach((): void => {
  disposePinia(pinia)
  vi.restoreAllMocks()
})
function mountPage(): ReturnType<typeof mount> {
  return mount(ShopCartView, {
    global: {
      components: { ElInputNumber },
      plugins: [pinia],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('ShopCartView', (): void => {
  it('載入現價，數量更新行小計與總計，結帳停用並附原因，清空需確認', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 2)
    const wrapper = mountPage()
    await flushPromises()
    expect(mocks.variants).toHaveBeenCalledExactlyOnceWith([10])
    expect(wrapper.get('h1').text()).toBe('購物車')
    expect(wrapper.text()).toContain('小計 NT$ 2,780')
    const checkout = wrapper.findAll('button').find((button) => button.text() === '去結帳')!
    expect(checkout.attributes('disabled')).toBeDefined()
    expect(wrapper.get('#shop-checkout-note').text()).toBe('結帳功能即將開放')
    wrapper.getComponent(ElInputNumber).vm.$emit('update:modelValue', 3)
    await flushPromises()
    expect(wrapper.text()).toContain('小計 NT$ 4,170')
    const confirm = mocks.confirm.mockRejectedValueOnce('cancel')
    const clear = wrapper.findAll('button').find((button) => button.text() === '清空購物車')!
    await clear.trigger('click')
    await flushPromises()
    expect(cart.totalQuantity).toBe(3)
    confirm.mockResolvedValueOnce('confirm')
    await clear.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('購物車還是空的')
    expect(wrapper.find('button.app-fab-solid').exists()).toBe(false)
    expect(
      wrapper.findAllComponents(RouterLinkStub).every((link) => link.props('to') === '/shop'),
    ).toBe(true)
  })

  it('失敗時保留項目與待更新價格，可重試；商品可手動移除', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 1)
    mocks.variants.mockRejectedValueOnce(new Error('network'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('待更新')
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('棒球帽')
    await wrapper.get('button[aria-label^="移除"]').trigger('click')
    await flushPromises()
    expect(cart.items).toEqual([])
    expect(wrapper.text()).toContain('購物車還是空的')
  })
})
