import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { ElDrawer, ElInputNumber } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import { useShopCartStore } from '../stores/shopCart'
import { createCartVariant, createResponse } from '../test/fixtures'
import ShopCartShell from './ShopCartShell.vue'

const mocks = vi.hoisted(() => ({ variants: vi.fn() }))
vi.mock('../api', () => ({ shopProductAPI: { getVariants: mocks.variants } }))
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
})

function mountShell(): ReturnType<typeof mount> {
  return mount(ShopCartShell, {
    attachTo: document.body,
    slots: { default: '<h1>商品目錄</h1>' },
    global: {
      components: { ElDrawer, ElInputNumber },
      plugins: [pinia],
      renderStubDefaultSlot: true,
      stubs: { teleport: true, transition: false, RouterLink: RouterLinkStub },
    },
  })
}

describe('ShopCartShell', (): void => {
  it('顯示內容與總件數徽章，加入時重建動畫且不自動開啟；手動開啟才看抽屜', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 2)
    const wrapper = mountShell()
    expect(wrapper.text()).toContain('商品目錄')
    const fab = wrapper.get('button.app-fab-solid')
    expect(fab.attributes('aria-label')).toBe('開啟購物車，共 2 件')
    expect(wrapper.getComponent(ElDrawer).props('modelValue')).toBe(false)
    expect(mocks.variants).not.toHaveBeenCalled()
    const badge = fab.get('span').element
    cart.add(10, 1)
    await flushPromises()
    expect(fab.get('span').element).not.toBe(badge)
    expect(fab.get('span').classes()).toContain('shop-cart-bump')
    expect(wrapper.getComponent(ElDrawer).props('modelValue')).toBe(false)
    await fab.trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(ElDrawer).props()).toMatchObject({
      modelValue: true,
      direction: 'rtl',
      size: '100%',
      closeOnPressEscape: true,
    })
    expect(wrapper.text()).toContain('NT$ 4,170')
    const cartLink = wrapper
      .findAllComponents(RouterLinkStub)
      .find((link) => link.props('to') === '/shop/cart')!
    expect(cartLink.text()).toBe('查看購物車')
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
    )
    await flushPromises()
    await vi.waitFor((): void => {
      expect(wrapper.getComponent(ElDrawer).props('modelValue')).toBe(false)
    })
  })

  it('空狀態有目錄連結且不查詢，錯誤可重試後顯示即時資料', async (): Promise<void> => {
    const wrapper = mountShell()
    await wrapper.get('button.app-fab-solid').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('購物車還是空的')
    expect(
      wrapper.findAllComponents(RouterLinkStub).some((link) => link.props('to') === '/shop'),
    ).toBe(true)
    expect(mocks.variants).not.toHaveBeenCalled()
    mocks.variants.mockRejectedValueOnce(new Error('network'))
    useShopCartStore().add(10, 1)
    await flushPromises()
    expect(wrapper.text()).toContain('商品資料待更新')
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(BaseLoadError).exists()).toBe(false)
    expect(wrapper.text()).toContain('棒球帽')
  })
})
