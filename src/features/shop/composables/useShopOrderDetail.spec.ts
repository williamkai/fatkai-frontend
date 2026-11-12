import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import type { OrderDetailRead } from '../types'
import { createDeferred, createOrder, createResponse } from '../test/fixtures'
import { useShopOrderDetail, type UseShopOrderDetailReturn } from './useShopOrderDetail'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  cancel: vi.fn(),
  confirm: vi.fn(),
  feedback: vi.fn(),
  unexpected: vi.fn(),
}))
vi.mock('../api', () => ({ shopOrderAPI: { get: mocks.get, cancel: mocks.cancel } }))
vi.mock('element-plus', () => ({ ElMessageBox: { confirm: mocks.confirm } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.feedback,
  showUnexpectedErrorToast: mocks.unexpected,
}))
enableAutoUnmount(afterEach)
beforeEach((): void => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue(createResponse(createOrder()))
  mocks.cancel.mockResolvedValue(createResponse(createOrder({ status: 'cancelled' })))
  mocks.confirm.mockResolvedValue('confirm')
})
async function setup(): Promise<{
  state: UseShopOrderDetailReturn
  router: Router
  unmount: () => void
}> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/shop/orders/:orderNumber', component: { render: (): null => null } }],
  })
  await router.push('/shop/orders/SH202611122345ABCD')
  let state!: UseShopOrderDetailReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopOrderDetail()
        return () => h('div')
      },
    }),
    { global: { plugins: [router] } },
  )
  await flushPromises()
  return { state, router, unmount: (): void => wrapper.unmount() }
}
describe('useShopOrderDetail', (): void => {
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
