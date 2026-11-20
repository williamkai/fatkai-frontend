import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import type { CheckoutPreviewRead } from '../types'
import { useShopCartStore } from '../stores/shopCart'
import {
  createCheckoutPreview,
  createDeferred,
  createOrder,
  createResponse,
  createSelectedStore,
  createShippingAddress,
  createShippingMethod,
} from '../test/fixtures'
import { useShopCheckout, type UseShopCheckoutReturn } from './useShopCheckout'
import { SHOP_CHECKOUT_DRAFT_KEY } from './useShopCheckoutDraft'

const mocks = vi.hoisted(() => ({
  methods: vi.fn(),
  addresses: vi.fn(),
  preview: vi.fn(),
  create: vi.fn(),
  mapGet: vi.fn(),
  mapCreate: vi.fn(),
  feedback: vi.fn(),
}))
vi.mock('../api', () => ({
  shopShippingMethodAPI: { list: mocks.methods },
  shopShippingAddressAPI: { list: mocks.addresses },
  shopCheckoutAPI: { preview: mocks.preview },
  shopOrderAPI: { create: mocks.create },
  shopStoreMapAPI: { get: mocks.mapGet, create: mocks.mapCreate },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))
enableAutoUnmount(afterEach)
let pinia: Pinia
beforeEach((): void => {
  vi.clearAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  mocks.methods.mockResolvedValue(createResponse([createShippingMethod()]))
  mocks.addresses.mockResolvedValue(createResponse([createShippingAddress()]))
  mocks.preview.mockResolvedValue(createResponse(createCheckoutPreview()))
  mocks.create.mockResolvedValue(createResponse(createOrder()))
  mocks.mapGet.mockResolvedValue(createResponse(createSelectedStore()))
})
afterEach((): void => {
  disposePinia(pinia)
})
async function setup(
  path = '/shop/checkout',
): Promise<{ state: UseShopCheckoutReturn; router: Router; unmount: () => void }> {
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
  let state!: UseShopCheckoutReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopCheckout()
        return () => h('div')
      },
    }),
    { global: { plugins: [pinia, router] } },
  )
  await flushPromises()
  return { state, router, unmount: (): void => wrapper.unmount() }
}

describe('useShopCheckout', (): void => {
  it('多種貨運方式不預選，尚未選擇時只送商品查預覽', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.methods.mockResolvedValueOnce(
      createResponse([createShippingMethod(), createShippingMethod({ id: 3 })]),
    )
    mocks.preview.mockResolvedValueOnce(
      createResponse(createCheckoutPreview({ shipping_fee: null, total: null })),
    )
    const { state } = await setup()
    expect(state.selectedMethodId.value).toBeNull()
    expect(mocks.addresses).not.toHaveBeenCalled()
    expect(mocks.preview).toHaveBeenCalledExactlyOnceWith({
      items: [{ variant_id: 10, quantity: 1 }],
      shipping_method_id: null,
    })
    expect(state.preview.value?.subtotal).toBe(1390)
    expect(state.canSubmit.value).toBe(false)
    state.selectedMethodId.value = 1
    await flushPromises()
    expect(state.canSubmit.value).toBe(true)
    expect(mocks.preview).toHaveBeenLastCalledWith({
      items: [{ variant_id: 10, quantity: 1 }],
      shipping_method_id: 1,
    })
  })
  it('唯一方式與預設地址可預選，成功後清空草稿與購物車並 replace 至訂單', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 1)
    sessionStorage.setItem(SHOP_CHECKOUT_DRAFT_KEY, '{}')
    const { state, router } = await setup()
    expect(state.canSubmit.value).toBe(true)
    state.buyerNote.value = '請小心包裝'
    const first = state.submit()
    const duplicate = state.submit()
    await Promise.all([first, duplicate])
    await flushPromises()
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith({
      items: [{ variant_id: 10, quantity: 1 }],
      shipping_method_id: 1,
      shipping_address_id: 2,
      expected_total: 1450,
      buyer_note: '請小心包裝',
    })
    expect(cart.items).toEqual([])
    expect(sessionStorage.getItem(SHOP_CHECKOUT_DRAFT_KEY)).toBeNull()
    expect(router.currentRoute.value.fullPath).toBe('/shop/orders/SH202611122345ABCD?pay=1')
    expect(state.isEmpty.value).toBe(false)
    expect(state.canSubmit.value).toBe(false)
  })
  it('金額變動只更新顯示，須再次送出並使用新 expected_total', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    const { state } = await setup()
    mocks.create.mockRejectedValueOnce(
      new AppError({
        code: 'SHOP_TOTAL_MISMATCH',
        message: '任意文案',
        status: 409,
        handled: true,
        data: { subtotal: 1500, shipping_fee: 60, total: 1560 },
      }),
    )
    const line = { ...createCheckoutPreview().lines[0]!, unit_price: 1500, line_total: 1500 }
    mocks.preview.mockResolvedValueOnce(
      createResponse(
        createCheckoutPreview({ lines: [line], subtotal: 1500, shipping_fee: 60, total: 1560 }),
      ),
    )
    await state.submit()
    // 重新取得整份預覽：明細單價與合計一起更新，不會只換合計
    expect(state.preview.value).toMatchObject({
      lines: [{ unit_price: 1500, line_total: 1500 }],
      subtotal: 1500,
      shipping_fee: 60,
      total: 1560,
    })
    expect(state.notice.value).toContain('再次送出')
    expect(mocks.create).toHaveBeenCalledOnce()
    expect(useShopCartStore().items).toHaveLength(1)
    await state.submit()
    expect(mocks.create.mock.calls[1]![0]).toMatchObject({ expected_total: 1560 })
  })
  it.each(['preview', 'submit'])(
    '下架錯誤列出名稱且保留購物車 (%s)',
    async (phase: string): Promise<void> => {
      const cart = useShopCartStore()
      cart.add(10, 1)
      const error = new AppError({
        code: 'SHOP_VARIANTS_UNPURCHASABLE',
        message: '任意文案',
        status: 409,
        handled: true,
        data: { variants: [{ variant_id: 10, product_name: '棒球帽', variant_name: '藍色' }] },
      })
      if (phase === 'preview') mocks.preview.mockRejectedValueOnce(error)
      const { state } = await setup()
      if (phase === 'submit') {
        mocks.create.mockRejectedValueOnce(error)
        await state.submit()
      }
      expect(state.unavailableVariants.value[0]?.product_name).toBe('棒球帽')
      expect(state.canSubmit.value).toBe(false)
      expect(cart.items).toHaveLength(1)
    },
  )
  it.each([
    ['SHOP_SHIPPING_MISMATCH', 400],
    ['RES_NOT_FOUND', 404],
  ] as const)(
    '失效貨運或地址重新載入並清除選擇 %s',
    async (code: string, status: number): Promise<void> => {
      useShopCartStore().add(10, 1)
      const { state } = await setup()
      mocks.create.mockRejectedValueOnce(
        new AppError({ code, message: 'gone', status, handled: true }),
      )
      await state.submit()
      expect(mocks.methods).toHaveBeenCalledTimes(2)
      expect(state.selectedMethodId.value).toBeNull()
      expect(state.addresses.selectedAddressId.value).toBeNull()
      expect(state.preview.value).toBeNull()
      expect(state.canSubmit.value).toBe(false)
      expect(state.notice.value).toContain('重新選擇')
    },
  )
  it('429 提醒等待，不清空購物車亦不自動重送', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    const { state } = await setup()
    mocks.create.mockRejectedValueOnce(
      new AppError({ code: 'RATE_LIMIT_EXCEEDED', message: 'rate', status: 429, handled: true }),
    )
    await state.submit()
    expect(state.notice.value).toContain('請稍候')
    expect(mocks.create).toHaveBeenCalledOnce()
    expect(useShopCartStore().items).toHaveLength(1)
  })

  it('多種方式的失效預覽也重新查收件資料，清除所有選擇後可重新開始', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.methods.mockResolvedValue(
      createResponse([createShippingMethod(), createShippingMethod({ id: 3 })]),
    )
    const { state } = await setup()
    state.selectedMethodId.value = 1
    await flushPromises()
    mocks.preview.mockRejectedValueOnce(
      new AppError({ code: 'RES_NOT_FOUND', message: 'gone', status: 404, handled: false }),
    )
    const before = mocks.addresses.mock.calls.length
    await state.refreshPreview()
    expect(mocks.methods).toHaveBeenCalledTimes(2)
    expect(mocks.addresses.mock.calls.length).toBeGreaterThan(before)
    expect(state.selectedMethodId.value).toBeNull()
    expect(state.addresses.selectedAddressId.value).toBeNull()
    expect(state.isLoadingPreview.value).toBe(false)
    state.selectedMethodId.value = 3
    await flushPromises()
    expect(state.canSubmit.value).toBe(true)
  })

  it('重新載入同一貨運方式時仍重新計算金額，避免沿用舊費用', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    const { state } = await setup()
    const pending = createDeferred<ApiResponse<CheckoutPreviewRead>>()
    mocks.preview.mockReturnValueOnce(pending.promise)
    mocks.methods.mockResolvedValueOnce(createResponse([createShippingMethod({ fee: 100 })]))
    await state.reloadMethods()
    expect(state.preview.value).toBeNull()
    expect(state.canSubmit.value).toBe(false)
    pending.resolve(createResponse(createCheckoutPreview({ shipping_fee: 100, total: 1490 })))
    await flushPromises()
    expect(state.preview.value?.total).toBe(1490)
    expect(state.canSubmit.value).toBe(true)
  })

  it('送出途中離頁，成功仍清除已結帳購物車，但不將使用者導離新頁面', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    const { state, router, unmount } = await setup()
    const pending = createDeferred<ApiResponse<ReturnType<typeof createOrder>>>()
    mocks.create.mockReturnValueOnce(pending.promise)
    const waiting = state.submit()
    unmount()
    await router.push('/shop/orders/SHother')
    pending.resolve(createResponse(createOrder()))
    await waiting
    expect(useShopCartStore().items).toEqual([])
    expect(router.currentRoute.value.fullPath).toBe('/shop/orders/SHother')
  })
  it('切換方法清空舊金額，較晚的舊預覽不能覆蓋新金額', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.methods.mockResolvedValueOnce(
      createResponse([createShippingMethod(), createShippingMethod({ id: 3 })]),
    )
    const { state } = await setup()
    const pending = createDeferred<ApiResponse<CheckoutPreviewRead>>()
    mocks.preview.mockReturnValueOnce(pending.promise)
    state.selectedMethodId.value = 1
    expect(state.preview.value).toBeNull()
    expect(state.canSubmit.value).toBe(false)
    state.selectedMethodId.value = 3
    await flushPromises()
    pending.resolve(createResponse(createCheckoutPreview({ total: 1 })))
    await flushPromises()
    expect(state.preview.value?.total).toBe(1450)
  })
  it('空購物車不查預覽、不送出；超過 50 種規格提供調整提示', async (): Promise<void> => {
    const { state } = await setup()
    expect(state.isEmpty.value).toBe(true)
    await state.submit()
    expect(mocks.preview).not.toHaveBeenCalled()
    expect(mocks.create).not.toHaveBeenCalled()
    const cart = useShopCartStore()
    for (let id = 1; id <= 51; ++id) cart.add(id, 1)
    await flushPromises()
    expect(state.notice.value).toContain('最多 50 種規格')
    expect(state.canSubmit.value).toBe(false)
  })
  it('門市返回還原草稿、只領取一次並自動開姓名電話對話框', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.methods.mockResolvedValueOnce(
      createResponse([
        createShippingMethod(),
        createShippingMethod({ id: 3, kind: 'store_pickup', store_brand: 'seven_eleven' }),
      ]),
    )
    sessionStorage.setItem(
      SHOP_CHECKOUT_DRAFT_KEY,
      JSON.stringify({ shippingMethodId: 3, buyerNote: '晚上收件' }),
    )
    const { state, router } = await setup('/shop/checkout?store_map_token=abc')
    expect(state.selectedMethodId.value).toBe(3)
    expect(state.buyerNote.value).toBe('晚上收件')
    expect(state.addresses.editorVisible.value).toBe(true)
    expect(state.addresses.pickedStore.value).toEqual(createSelectedStore())
    expect(mocks.mapGet).toHaveBeenCalledExactlyOnceWith('abc')
    expect(router.currentRoute.value.query).toEqual({})
  })
  it('門市失效仍還原草稿並移除錯誤 query', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    sessionStorage.setItem(
      SHOP_CHECKOUT_DRAFT_KEY,
      JSON.stringify({ shippingMethodId: 1, buyerNote: '保留備註' }),
    )
    const { state, router } = await setup('/shop/checkout?store_map_error=invalid_session')
    expect(state.buyerNote.value).toBe('保留備註')
    expect(state.storeMap.notice.value).toContain('已失效')
    expect(router.currentRoute.value.query).toEqual({})
    expect(mocks.mapGet).not.toHaveBeenCalled()
  })
  it('離頁後忽略預覽失敗', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    const { state, unmount } = await setup()
    const pending = createDeferred<ApiResponse<CheckoutPreviewRead>>()
    mocks.preview.mockReturnValueOnce(pending.promise)
    const waiting = state.refreshPreview()
    unmount()
    pending.reject(new Error('after leave'))
    await waiting
    expect(mocks.feedback).not.toHaveBeenCalled()
  })
})
