import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { useShopCartStore } from '../stores/shopCart'
import type { ProductVariantCartRead } from '../types'
import { createCartVariant, createDeferred, createResponse } from '../test/fixtures'
import { useShopCart, type UseShopCartReturn } from './useShopCart'

const mocks = vi.hoisted(() => ({
  variants: vi.fn(),
  feedback: vi.fn(),
  unexpected: vi.fn(),
  confirm: vi.fn(),
}))
vi.mock('../api', () => ({ shopProductAPI: { getVariants: mocks.variants } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.feedback,
  showUnexpectedErrorToast: mocks.unexpected,
}))
vi.mock('element-plus', () => ({ ElMessageBox: { confirm: mocks.confirm } }))
enableAutoUnmount(afterEach)
let pinia: Pinia
beforeEach((): void => {
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.clearAllMocks()
  mocks.variants.mockResolvedValue(createResponse([createCartVariant()]))
  mocks.confirm.mockResolvedValue('confirm')
})
afterEach((): void => {
  disposePinia(pinia)
})

async function mountCart(page = false): Promise<{ state: UseShopCartReturn; unmount: () => void }> {
  let state!: UseShopCartReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopCart(page)
        return () => h('div')
      },
    }),
    { global: { plugins: [pinia] } },
  )
  await flushPromises()
  return { state, unmount: (): void => wrapper.unmount() }
}

describe('useShopCart', (): void => {
  it('空購物車掛載、開抽屜與手動重試都不呼叫批次 API', async (): Promise<void> => {
    const { state } = await mountCart(true)
    state.drawerVisible.value = true
    await state.refresh()
    await flushPromises()
    expect(mocks.variants).not.toHaveBeenCalled()
    expect(state.rows.value).toEqual([])
    expect(state.subtotal.value).toBe(0)
  })

  it('按 ID 配對無序回應，下架與缺失列保留、排除小計但計入徽章', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(11, 2)
    cart.add(10, 3)
    cart.add(12, 4)
    mocks.variants.mockResolvedValueOnce(
      createResponse([
        createCartVariant({ id: 10, price: 1500 }),
        createCartVariant({ id: 11, name: '紅色', is_purchasable: false }),
      ]),
    )
    const { state } = await mountCart(true)
    expect(mocks.variants).toHaveBeenCalledExactlyOnceWith([11, 10, 12])
    expect(state.rows.value.map((row) => [row.variantId, row.status, row.variant?.id])).toEqual([
      [11, 'unavailable', 11],
      [10, 'available', 10],
      [12, 'unavailable', undefined],
    ])
    expect(state.subtotal.value).toBe(4500)
    expect(state.totalQuantity.value).toBe(9)
    state.setQuantity(10, 2)
    await flushPromises()
    expect(state.subtotal.value).toBe(3000)
    expect(mocks.variants).toHaveBeenCalledOnce()
    state.remove(11)
    expect(cart.items.map((item) => item.variantId)).toEqual([10, 12])
  })

  it('抽屜每次開啟重查現價，加入新 ID 時背景更新，既有數量修改不重查', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 1)
    const { state } = await mountCart()
    expect(mocks.variants).not.toHaveBeenCalled()
    state.drawerVisible.value = true
    await flushPromises()
    expect(state.subtotal.value).toBe(1390)
    state.drawerVisible.value = false
    await flushPromises()
    mocks.variants.mockResolvedValueOnce(createResponse([createCartVariant({ price: 1600 })]))
    state.drawerVisible.value = true
    await flushPromises()
    expect(state.subtotal.value).toBe(1600)
    state.drawerVisible.value = false
    cart.add(10, 2)
    await flushPromises()
    expect(mocks.variants).toHaveBeenCalledTimes(2)
    cart.add(11, 2)
    await flushPromises()
    expect(mocks.variants).toHaveBeenLastCalledWith([10, 11])
    expect(state.drawerVisible.value).toBe(false)
    expect(state.addRevision.value).toBe(3)
  })

  it('超過 100 個規格分批查詢且仍依 ID 配對', async (): Promise<void> => {
    const cart = useShopCartStore()
    for (let id = 1; id <= 101; id += 1) cart.add(id, 1)
    mocks.variants.mockImplementation(
      async (ids: number[]): Promise<ApiResponse<ProductVariantCartRead[]>> =>
        createResponse([...ids].reverse().map((id) => createCartVariant({ id, price: id }))),
    )
    const { state } = await mountCart(true)
    expect(mocks.variants.mock.calls.map((call) => (call[0] as number[]).length)).toEqual([100, 1])
    expect(state.subtotal.value).toBe(5151)
    expect(state.rows.value[100]?.variant?.id).toBe(101)
  })

  it('載入或錯誤時不把商品誤判下架，保留購物車並可重試', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 1)
    const pending = createDeferred<ApiResponse<ProductVariantCartRead[]>>()
    mocks.variants.mockReturnValueOnce(pending.promise)
    const { state } = await mountCart(true)
    expect(state.isLoading.value).toBe(true)
    expect(state.rows.value[0]?.status).toBe('pending')
    const error = new AppError({ message: 'failed', code: 'UNKNOWN', status: 503, handled: true })
    pending.reject(error)
    await flushPromises()
    expect(state.loadError.value).toBe(true)
    expect(state.rows.value[0]?.status).toBe('pending')
    expect(state.subtotal.value).toBe(0)
    expect(mocks.feedback).toHaveBeenCalledExactlyOnceWith(error, '購物車更新失敗')
    await state.refresh()
    expect(state.loadError.value).toBe(false)
    expect(state.rows.value[0]?.status).toBe('available')
    expect(cart.totalQuantity).toBe(1)
  })

  it('業務失敗也提供重試；舊成功回應不蓋新價格', async (): Promise<void> => {
    useShopCartStore().add(10, 1)
    mocks.variants.mockResolvedValueOnce({ result: false, message: '暫停服務', data: [] })
    const { state } = await mountCart(true)
    expect(state.loadError.value).toBe(true)
    expect(mocks.feedback).toHaveBeenCalledWith(
      expect.objectContaining({ message: '暫停服務' }),
      '購物車更新失敗',
    )
    const old = createDeferred<ApiResponse<ProductVariantCartRead[]>>()
    mocks.variants.mockReturnValueOnce(old.promise)
    const waiting = state.refresh()
    mocks.variants.mockResolvedValueOnce(createResponse([createCartVariant({ price: 2000 })]))
    await state.refresh()
    old.resolve(createResponse([createCartVariant({ price: 1 })]))
    await waiting
    expect(state.subtotal.value).toBe(2000)
  })

  it('清空後與離頁後的舊失敗都不污染狀態或吐出回饋', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 1)
    const old = createDeferred<ApiResponse<ProductVariantCartRead[]>>()
    mocks.variants.mockReturnValueOnce(old.promise)
    const { state, unmount } = await mountCart(true)
    cart.clear()
    await flushPromises()
    old.reject(new Error('old'))
    await flushPromises()
    expect(state.rows.value).toEqual([])
    expect(state.loadError.value).toBe(false)
    expect(mocks.feedback).not.toHaveBeenCalled()
    cart.add(10, 1)
    await flushPromises()
    const afterLeave = createDeferred<ApiResponse<ProductVariantCartRead[]>>()
    mocks.variants.mockReturnValueOnce(afterLeave.promise)
    const waiting = state.refresh()
    unmount()
    afterLeave.reject(new Error('after leave'))
    await waiting
    expect(mocks.feedback).not.toHaveBeenCalled()
  })

  it('只有確認才清空；取消、關閉與非預期錯誤保留購物車', async (): Promise<void> => {
    const cart = useShopCartStore()
    cart.add(10, 1)
    const { state } = await mountCart()
    for (const reason of ['cancel', 'close', new Error('dialog failure')]) {
      mocks.confirm.mockRejectedValueOnce(reason)
      await state.clearCart()
      expect(cart.totalQuantity).toBe(1)
    }
    expect(mocks.unexpected).toHaveBeenCalledOnce()
    await state.clearCart()
    expect(cart.totalQuantity).toBe(0)
    expect(mocks.confirm).toHaveBeenLastCalledWith(
      '確定要清空購物車嗎？',
      '清空購物車',
      expect.objectContaining({ confirmButtonText: '清空' }),
    )
    await state.clearCart()
    expect(mocks.confirm).toHaveBeenCalledTimes(4)
  })
})
