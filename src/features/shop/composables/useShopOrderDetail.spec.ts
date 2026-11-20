import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import type { OrderDetailRead } from '../types'
import { createDeferred, createOrder, createPayment, createResponse } from '../test/fixtures'
import ShopPaymentForm from '../components/ShopPaymentForm.vue'
import {
  PAYMENT_POLL_INTERVAL_MS,
  PAYMENT_POLL_MAX_ATTEMPTS,
  useShopOrderDetail,
  type UseShopOrderDetailReturn,
} from './useShopOrderDetail'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  cancel: vi.fn(),
  startPayment: vi.fn(),
  confirm: vi.fn(),
  feedback: vi.fn(),
  unexpected: vi.fn(),
}))
vi.mock('../api', () => ({
  shopOrderAPI: { get: mocks.get, cancel: mocks.cancel, startPayment: mocks.startPayment },
}))
vi.mock('element-plus', () => ({ ElMessageBox: { confirm: mocks.confirm } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.feedback,
  showUnexpectedErrorToast: mocks.unexpected,
}))
enableAutoUnmount(afterEach)
afterEach((): void => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
beforeEach((): void => {
  vi.resetAllMocks()
  mocks.get.mockResolvedValue(createResponse(createOrder()))
  mocks.cancel.mockResolvedValue(createResponse(createOrder({ status: 'cancelled' })))
  mocks.confirm.mockResolvedValue('confirm')
  mocks.startPayment.mockResolvedValue(createResponse(createPayment()))
  vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation((): void => undefined)
})
async function setup(path = '/shop/orders/SH202611122345ABCD'): Promise<{
  state: UseShopOrderDetailReturn
  router: Router
  unmount: () => void
}> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/shop/orders/:orderNumber', component: { render: (): null => null } }],
  })
  await router.push(path)
  let state!: UseShopOrderDetailReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopOrderDetail()
        return () =>
          h(ShopPaymentForm, { payment: state.paymentForm.value, onError: state.paymentFormError })
      },
    }),
    { global: { plugins: [router] } },
  )
  await flushPromises()
  return { state, router, unmount: (): void => wrapper.unmount() }
}
describe('useShopOrderDetail', (): void => {
  it('發起付款防止重複送出、停用取消，並提交 API 原樣回傳的簽章表單', async (): Promise<void> => {
    const { state } = await setup()
    const pending = createDeferred<ApiResponse<ReturnType<typeof createPayment>>>()
    mocks.startPayment.mockReturnValueOnce(pending.promise)
    const starting = state.startPayment()
    await state.startPayment()
    await state.cancel()
    expect(state.isStartingPayment.value).toBe(true)
    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.startPayment).toHaveBeenCalledExactlyOnceWith('SH202611122345ABCD')
    const payment = createPayment()
    pending.resolve(createResponse(payment))
    await starting
    await flushPromises()
    expect(state.paymentForm.value).toEqual(payment)
    expect(HTMLFormElement.prototype.submit).toHaveBeenCalledOnce()
    const form = vi.mocked(HTMLFormElement.prototype.submit).mock.instances[0] as HTMLFormElement
    expect(Object.fromEntries(new FormData(form))).toEqual(
      Object.fromEntries(
        Object.entries(payment.fields).map(([key, value]) => [key, String(value)]),
      ),
    )
    state.paymentFormError('付款頁面無法開啟')
    expect(state.isStartingPayment.value).toBe(false)
    expect(state.paymentForm.value).toBeNull()
    expect(state.notice.value).toBe('付款頁面無法開啟')
  })

  it.each([
    ['SHOP_ORDER_STATE_CONFLICT', '狀態已變更'],
    ['SHOP_PAYMENT_WINDOW_CLOSED', '請重新下單'],
    ['SHOP_PAYMENT_ATTEMPTS_EXHAUSTED', '請重新下單'],
  ])('付款 %s 重新載入訂單並提示，不重試付款', async (code, message): Promise<void> => {
    const { state } = await setup()
    mocks.startPayment.mockRejectedValueOnce(
      new AppError({ code, message: 'conflict', status: 409, handled: true }),
    )
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ can_start_payment: false })))
    await state.startPayment()
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(mocks.startPayment).toHaveBeenCalledOnce()
    expect(state.notice.value).toContain(message)
    expect(state.order.value?.can_start_payment).toBe(false)
    expect(state.isStartingPayment.value).toBe(false)
  })

  it('付款 404 使用找不到訂單畫面', async (): Promise<void> => {
    const { state } = await setup()
    mocks.startPayment.mockRejectedValueOnce(
      new AppError({ code: 'RES_NOT_FOUND', message: 'gone', status: 404, handled: true }),
    )
    await state.startPayment()
    expect(state.isNotFound.value).toBe(true)
    expect(state.order.value).toBeNull()
    expect(state.isStartingPayment.value).toBe(false)
  })

  it.each([
    [429, 'RATE_LIMIT_EXCEEDED', '操作過於頻繁'],
    [503, 'SYS_UNAVAILABLE', '發起付款失敗'],
  ])('付款失敗 %s 保留訂單與提示，無自動重試', async (status, code, message): Promise<void> => {
    const { state } = await setup()
    const error = new AppError({ code, message: 'error', status, handled: false })
    mocks.startPayment.mockRejectedValueOnce(error)
    await state.startPayment()
    expect(state.notice.value).toContain(message)
    expect(state.order.value).not.toBeNull()
    expect(state.isStartingPayment.value).toBe(false)
    expect(mocks.feedback).toHaveBeenCalledWith(error, state.notice.value)
    expect(mocks.startPayment).toHaveBeenCalledOnce()
  })

  it.each([
    { can_start_payment: false },
    { status: 'paid' as const },
    { status: 'cancelled' as const },
    { status: 'expired' as const },
  ])('不可付款的訂單不發起付款 %j', async (overrides): Promise<void> => {
    mocks.get.mockResolvedValueOnce(createResponse(createOrder(overrides)))
    const { state } = await setup()
    await state.startPayment()
    expect(mocks.startPayment).not.toHaveBeenCalled()
  })

  it('付款中切換訂單，舊付款回應不得提交表單', async (): Promise<void> => {
    const { state, router } = await setup()
    const pending = createDeferred<ApiResponse<ReturnType<typeof createPayment>>>()
    mocks.startPayment.mockReturnValueOnce(pending.promise)
    const starting = state.startPayment()
    await router.push('/shop/orders/SHother')
    await flushPromises()
    pending.resolve(createResponse(createPayment()))
    await starting
    await flushPromises()
    expect(state.paymentForm.value).toBeNull()
    expect(HTMLFormElement.prototype.submit).not.toHaveBeenCalled()
  })

  it('回站先清除旗標並保留其他 query/hash，晚到的 paid 停止輪詢並顯示成功', async (): Promise<void> => {
    vi.useFakeTimers()
    mocks.get.mockImplementation(
      async (): Promise<ApiResponse<OrderDetailRead>> => createResponse(createOrder()),
    )
    const { state, router } = await setup(
      '/shop/orders/SH202611122345ABCD?payment=returned&keep=yes#summary',
    )
    expect(router.currentRoute.value.fullPath).toBe(
      '/shop/orders/SH202611122345ABCD?keep=yes#summary',
    )
    expect(state.isConfirming.value).toBe(true)
    await state.startPayment()
    await state.cancel()
    expect(mocks.startPayment).not.toHaveBeenCalled()
    expect(mocks.confirm).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    expect(state.isConfirming.value).toBe(true)
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ status: 'paid' })))
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    expect(state.order.value?.status).toBe('paid')
    expect(state.isConfirming.value).toBe(false)
    expect(state.isPaymentSucceeded.value).toBe(true)
    expect(state.notice.value).toBe('')
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledTimes(3)
  })

  it.each([
    { latest_payment_status: 'failed' as const },
    { status: 'cancelled' as const },
    { status: 'expired' as const },
  ])('輪詢得到 %j 停止確認', async (overrides): Promise<void> => {
    vi.useFakeTimers()
    const { state } = await setup('/shop/orders/SH202611122345ABCD?payment=returned')
    mocks.get.mockResolvedValueOnce(createResponse(createOrder(overrides)))
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    expect(state.isConfirming.value).toBe(false)
    expect(state.order.value).toMatchObject(overrides)
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it.each([
    { latest_payment_status: 'failed' as const },
    { status: 'paid' as const },
    { status: 'cancelled' as const },
    { status: 'expired' as const },
  ])('回站初次載入 %j 不開始輪詢', async (overrides): Promise<void> => {
    vi.useFakeTimers()
    mocks.get.mockResolvedValueOnce(createResponse(createOrder(overrides)))
    const { state } = await setup('/shop/orders/SH202611122345ABCD?payment=returned')
    expect(state.isConfirming.value).toBe(false)
    expect(state.isPaymentSucceeded.value).toBe(overrides.status === 'paid')
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledOnce()
  })

  it('第十次仍待付款結束確認；中間查詢失敗計次且保留明細，不顯示錯誤畫面', async (): Promise<void> => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    const { state } = await setup('/shop/orders/SH202611122345ABCD?payment=returned')
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    mocks.get.mockRejectedValueOnce(new Error('temporary'))
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    expect(state.isConfirming.value).toBe(true)
    expect(state.order.value).not.toBeNull()
    expect(state.loadError.value).toBe(false)
    expect(console.warn).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * (PAYMENT_POLL_MAX_ATTEMPTS - 3))
    expect(state.isConfirming.value).toBe(true)
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    expect(state.isConfirming.value).toBe(false)
    expect(state.notice.value).toBe('付款結果尚未確認，請稍後重新整理本頁')
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledTimes(1 + PAYMENT_POLL_MAX_ATTEMPTS)
  })

  it('輪詢請求未完成時不重疊；卸載後忽略回應且不再排程', async (): Promise<void> => {
    vi.useFakeTimers()
    const { state, unmount } = await setup('/shop/orders/SH202611122345ABCD?payment=returned')
    const pending = createDeferred<ApiResponse<OrderDetailRead>>()
    mocks.get.mockReturnValueOnce(pending.promise)
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledTimes(2)
    unmount()
    pending.resolve(createResponse(createOrder({ status: 'paid' })))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(state.order.value?.status).toBe('pending_payment')
  })

  it('卸載時清除尚未執行的輪詢計時器', async (): Promise<void> => {
    vi.useFakeTimers()
    const { unmount } = await setup('/shop/orders/SH202611122345ABCD?payment=returned')
    unmount()
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledOnce()
  })

  it('切換訂單會停止輪詢並忽略舊查詢的結果', async (): Promise<void> => {
    vi.useFakeTimers()
    const { state, router } = await setup('/shop/orders/SH202611122345ABCD?payment=returned')
    const pending = createDeferred<ApiResponse<OrderDetailRead>>()
    mocks.get.mockReturnValueOnce(pending.promise)
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS)
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ order_number: 'SHother' })))
    await router.push('/shop/orders/SHother')
    await flushPromises()
    pending.resolve(createResponse(createOrder({ status: 'paid' })))
    await flushPromises()
    expect(state.isConfirming.value).toBe(false)
    expect(state.order.value?.order_number).toBe('SHother')
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(mocks.get).toHaveBeenCalledTimes(3)
  })

  it('一般載入與重新整理不輪詢、不自動付款', async (): Promise<void> => {
    vi.useFakeTimers()
    const { state } = await setup()
    await state.reload()
    await vi.advanceTimersByTimeAsync(PAYMENT_POLL_INTERVAL_MS * 20)
    expect(state.isConfirming.value).toBe(false)
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(mocks.startPayment).not.toHaveBeenCalled()
  })

  it('pay=1 先清除旗標，再自動付款一次；reload 與重掛頁面都不重試', async (): Promise<void> => {
    const { state, router, unmount } = await setup(
      '/shop/orders/SH202611122345ABCD?pay=1&keep=yes#summary',
    )
    expect(router.currentRoute.value.fullPath).toBe(
      '/shop/orders/SH202611122345ABCD?keep=yes#summary',
    )
    expect(mocks.startPayment).toHaveBeenCalledOnce()
    await state.reload()
    unmount()
    await setup(router.currentRoute.value.fullPath)
    expect(mocks.startPayment).toHaveBeenCalledOnce()
  })

  it('自動付款失敗停留頁面，讓使用者手動重試', async (): Promise<void> => {
    mocks.startPayment.mockRejectedValueOnce(
      new AppError({ code: 'SYS_UNAVAILABLE', message: 'busy', status: 503, handled: true }),
    )
    const { state } = await setup('/shop/orders/SH202611122345ABCD?pay=1')
    expect(state.notice.value).toContain('發起付款失敗')
    expect(state.isStartingPayment.value).toBe(false)
    expect(state.order.value?.can_start_payment).toBe(true)
    await state.reload()
    expect(mocks.startPayment).toHaveBeenCalledOnce()
    await state.startPayment()
    expect(mocks.startPayment).toHaveBeenCalledTimes(2)
  })

  it('can_start_payment=false 不自動付款', async (): Promise<void> => {
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ can_start_payment: false })))
    const { router } = await setup('/shop/orders/SH202611122345ABCD?pay=1')
    expect(router.currentRoute.value.query).toEqual({})
    expect(mocks.startPayment).not.toHaveBeenCalled()
  })

  it('回站旗標優先，兩個旗標都清除且不自動付款', async (): Promise<void> => {
    vi.useFakeTimers()
    const { state, router } = await setup('/shop/orders/SH202611122345ABCD?pay=1&payment=returned')
    expect(router.currentRoute.value.query).toEqual({})
    expect(state.isConfirming.value).toBe(true)
    expect(mocks.startPayment).not.toHaveBeenCalled()
  })

  it('原樣傳遞訂單編號，確認後取消，重複點擊只送一次', async (): Promise<void> => {
    const { state } = await setup()
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('SH202611122345ABCD')
    await Promise.all([state.cancel(), state.cancel()])
    expect(mocks.confirm).toHaveBeenCalledOnce()
    expect(mocks.cancel).toHaveBeenCalledExactlyOnceWith('SH202611122345ABCD')
    expect(state.order.value?.status).toBe('cancelled')
    await state.cancel()
    expect(mocks.cancel).toHaveBeenCalledOnce()
  })
  it.each(['cancel', 'close'])(
    '關閉或放棄確認不呼叫取消 API %s',
    async (reason: string): Promise<void> => {
      const { state } = await setup()
      mocks.confirm.mockRejectedValueOnce(reason)
      await state.cancel()
      expect(mocks.cancel).not.toHaveBeenCalled()
      expect(state.isCancelling.value).toBe(false)
    },
  )
  it('狀態衝突重新載入並說明，不自動重試取消', async (): Promise<void> => {
    const { state } = await setup()
    mocks.cancel.mockRejectedValueOnce(
      new AppError({
        code: 'SHOP_ORDER_STATE_CONFLICT',
        message: '任意文案',
        status: 409,
        handled: true,
      }),
    )
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ status: 'expired' })))
    await state.cancel()
    expect(state.order.value?.status).toBe('expired')
    expect(state.notice.value).toContain('狀態已變更')
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(mocks.cancel).toHaveBeenCalledOnce()
  })
  it('404 顯示找不到；其他失敗可重試', async (): Promise<void> => {
    mocks.get.mockRejectedValueOnce(
      new AppError({ code: 'RES_NOT_FOUND', message: 'gone', status: 404, handled: false }),
    )
    const { state } = await setup()
    expect(state.isNotFound.value).toBe(true)
    expect(state.loadError.value).toBe(false)
    mocks.get.mockRejectedValueOnce(
      new AppError({ code: 'SYS_UNAVAILABLE', message: 'busy', status: 503, handled: true }),
    )
    await state.reload()
    expect(state.isNotFound.value).toBe(false)
    expect(state.loadError.value).toBe(true)
    await state.reload()
    expect(state.order.value?.order_number).toBe('SH202611122345ABCD')
    expect(state.loadError.value).toBe(false)
  })
  it('路由切換不顯示舊訂單，舊請求與離頁後錯誤不覆蓋', async (): Promise<void> => {
    const { state, router, unmount } = await setup()
    const old = createDeferred<ApiResponse<OrderDetailRead>>()
    mocks.get.mockReturnValueOnce(old.promise)
    const waiting = state.reload()
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ order_number: 'SHopaque' })))
    await router.push('/shop/orders/SHopaque')
    await flushPromises()
    expect(state.order.value?.order_number).toBe('SHopaque')
    old.resolve(createResponse(createOrder()))
    await waiting
    expect(state.order.value?.order_number).toBe('SHopaque')
    const failed = createDeferred<ApiResponse<OrderDetailRead>>()
    mocks.get.mockReturnValueOnce(failed.promise)
    const leaving = state.reload()
    unmount()
    failed.reject(new Error('after leave'))
    await leaving
    expect(mocks.feedback).not.toHaveBeenCalled()
  })
  it('等待確認期間若切換訂單，不對新訂單發送取消', async (): Promise<void> => {
    const { state, router } = await setup()
    const confirmation = createDeferred<string>()
    mocks.confirm.mockReturnValueOnce(confirmation.promise)
    const cancelling = state.cancel()
    mocks.get.mockResolvedValueOnce(createResponse(createOrder({ order_number: 'SHother' })))
    await router.push('/shop/orders/SHother')
    await flushPromises()
    confirmation.resolve('confirm')
    await cancelling
    expect(mocks.cancel).not.toHaveBeenCalled()
  })
})
