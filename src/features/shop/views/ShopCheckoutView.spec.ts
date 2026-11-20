import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElDialog } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { useShopCartStore } from '../stores/shopCart'
import {
  createCheckoutPreview,
  createOrder,
  createResponse,
  createSelectedStore,
  createShippingAddress,
  createShippingMethod,
} from '../test/fixtures'
import ShopCheckoutView from './ShopCheckoutView.vue'

const mocks = vi.hoisted(() => ({
  methods: vi.fn(),
  addresses: vi.fn(),
  addressCreate: vi.fn(),
  preview: vi.fn(),
  create: vi.fn(),
  mapGet: vi.fn(),
}))
vi.mock('../api', () => ({
  shopShippingMethodAPI: { list: mocks.methods },
  shopShippingAddressAPI: { list: mocks.addresses, create: mocks.addressCreate },
  shopCheckoutAPI: { preview: mocks.preview },
  shopOrderAPI: { create: mocks.create },
  shopStoreMapAPI: { get: mocks.mapGet },
}))
enableAutoUnmount(afterEach)
let pinia: Pinia
beforeEach((): void => {
  vi.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  mocks.methods.mockResolvedValue(
    createResponse([
      createShippingMethod(),
      createShippingMethod({
        id: 3,
        name: '超商取貨',
        kind: 'store_pickup',
        store_brand: 'seven_eleven',
      }),
    ]),
  )
  mocks.addresses.mockResolvedValue(createResponse([createShippingAddress()]))
  mocks.preview.mockImplementation(async (data: { shipping_method_id: number | null }) =>
    createResponse(
      createCheckoutPreview(data.shipping_method_id ? {} : { shipping_fee: null, total: null }),
    ),
  )
  mocks.create.mockResolvedValue(createResponse(createOrder()))
  mocks.mapGet.mockResolvedValue(createResponse(createSelectedStore()))
})
afterEach((): void => {
  disposePinia(pinia)
})
async function mountPage(path = '/shop/checkout'): Promise<ReturnType<typeof mount>> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/shop/checkout', component: { render: (): null => null } },
      {
        path: '/shop/orders/:orderNumber',
        name: 'ShopOrderDetail',
        component: { render: (): null => null },
      },
    ],
  })
  await router.push(path)
  const wrapper = mount(ShopCheckoutView, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router],
      renderStubDefaultSlot: true,
      components: { ElDialog },
      stubs: { teleport: true, transition: false, RouterLink: RouterLinkStub },
    },
  })
  await flushPromises()
  return wrapper
}

describe('ShopCheckoutView', (): void => {
  it('依序組裝結帳區塊，選擇貨運與地址後可提交，商品數量唯讀', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    const wrapper = await mountPage()
    expect(wrapper.get('h1').text()).toBe('結帳')
    expect(wrapper.text()).toContain('請先選擇貨運方式')
    const submit = wrapper.findAll('button').find((button) => button.text() === '送出訂單')!
    expect(submit.attributes('disabled')).toBeDefined()
    await wrapper.get('input[name="shipping-method"][value="1"]').setValue()
    await flushPromises()
    expect(wrapper.text()).toContain('王小明')
    expect(submit.attributes('disabled')).toBeUndefined()
    expect(submit.element.parentElement?.classList.contains('fixed')).toBe(true)
    expect(wrapper.get('textarea').attributes('maxlength')).toBe('1000')
    expect(wrapper.find('input[type="number"]').exists()).toBe(false)
    await wrapper.get('textarea').setValue('請小心包裝')
    expect(wrapper.get('#shop-buyer-note-count').text()).toBe('5 / 1000')
    await submit.trigger('click')
    await flushPromises()
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ buyer_note: '請小心包裝', expected_total: 1450 }),
    )
    expect(useShopCartStore().items).toEqual([])
    expect(wrapper.text()).not.toContain('購物車還是空的')
  })
  it('空購物車提供目錄連結，不顯示送出按鈕', async (): Promise<void> => {
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('購物車還是空的')
    expect(
      wrapper.findAllComponents(RouterLinkStub).some((link) => link.props('to') === '/shop'),
    ).toBe(true)
    expect(wrapper.findAll('button').some((button) => button.text() === '送出訂單')).toBe(false)
  })
  it('預覽下架錯誤顯示商品名稱與返回購物車連結', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.preview.mockRejectedValueOnce(
      new AppError({
        code: 'SHOP_VARIANTS_UNPURCHASABLE',
        message: 'gone',
        status: 409,
        handled: true,
        data: { variants: [{ variant_id: 10, product_name: '棒球帽', variant_name: '藍色' }] },
      }),
    )
    const wrapper = await mountPage()
    expect(wrapper.get('[aria-label="無法購買的商品"]').text()).toContain('棒球帽 藍色')
    expect(wrapper.text()).toContain('返回購物車調整商品與數量')
    expect(useShopCartStore().items).toHaveLength(1)
  })
  it('門市返回自動開啟唯讀門市表單，儲存後選取新地址', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.addresses.mockResolvedValue(createResponse([]))
    const address = createShippingAddress({
      id: 7,
      kind: 'store_pickup',
      postal_code: null,
      city: null,
      district: null,
      address_line: null,
      ...createSelectedStore(),
    })
    mocks.addressCreate.mockResolvedValueOnce(createResponse(address))
    const wrapper = await mountPage('/shop/checkout?store_map_token=abc')
    expect(wrapper.getComponent(ElDialog).props('modelValue')).toBe(true)
    expect(wrapper.get('[aria-label="已選門市"]').text()).toContain('7-ELEVEN 台北門市')
    await wrapper.get('input[name="recipient_name"]').setValue('陳小華')
    await wrapper.get('input[name="recipient_phone"]').setValue('0987654321')
    mocks.addresses.mockResolvedValueOnce(createResponse([address]))
    await wrapper.getComponent(ElDialog).get('form').trigger('submit')
    await flushPromises()
    expect(mocks.addressCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient_name: '陳小華',
        recipient_phone: '0987654321',
        ...createSelectedStore(),
      }),
    )
    expect(
      (wrapper.get('input[name="shipping-address"]').element as HTMLInputElement).checked,
    ).toBe(true)
    expect(wrapper.getComponent(ElDialog).props('modelValue')).toBe(false)
  })
})
