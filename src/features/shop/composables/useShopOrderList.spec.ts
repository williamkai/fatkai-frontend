import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse, PaginatedData } from '@/core/types'
import { AppError } from '@/core/http/errors'
import type { OrderListRead, OrderStatus } from '../types/checkout'
import { createDeferred, createOrderListItem, createOrderPage } from '../test/fixtures'
import { useShopOrderList, type UseShopOrderListReturn } from './useShopOrderList'

const mocks = vi.hoisted(() => ({ list: vi.fn(), error: vi.fn(), feedback: vi.fn() }))
vi.mock('../api/checkout', () => ({ shopOrderAPI: { list: mocks.list } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))

async function mountList(): Promise<{ state: UseShopOrderListReturn; unmount: () => void }> {
  let state!: UseShopOrderListReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopOrderList()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  return { state, unmount: (): void => wrapper.unmount() }
}

describe('useShopOrderList', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue(createOrderPage([createOrderListItem()]))
  })

  it('初次載入使用後端預設排序與 20 筆分頁，保留 opaque 訂單編號', async (): Promise<void> => {
    const rows = [
      createOrderListItem({ order_number: 'opaque-new' }),
      createOrderListItem({ order_number: 'opaque-old' }),
    ]
    mocks.list.mockResolvedValueOnce(createOrderPage(rows, { total: 22, total_pages: 2 }))
    const { state, unmount } = await mountList()
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith({ page: 1, per_page: 20 })
    expect(state.orders.value).toEqual(rows)
    expect(state.total.value).toBe(22)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('換頁後切換每個狀態都回第一頁；全部省略 status，同狀態不重送', async (): Promise<void> => {
    const { state, unmount } = await mountList()
    const statuses: (OrderStatus | undefined)[] = [
      'pending_payment',
      'paid',
      'cancelled',
      'expired',
      undefined,
    ]
    for (const status of statuses) {
      state.changePage(2)
      await flushPromises()
      expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
      state.setStatus(status)
      await flushPromises()
      expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, per_page: 20, status })
      mocks.list.mockClear()
      state.setStatus(status)
      expect(mocks.list).not.toHaveBeenCalled()
    }
    unmount()
  })

  it('載入失敗交給 useBaseList，成功重試後清除錯誤', async (): Promise<void> => {
    const error = new AppError({ message: 'failed', code: 'UNKNOWN', status: 500, handled: true })
    mocks.list.mockRejectedValueOnce(error)
    const { state, unmount } = await mountList()
    expect(state.loadError.value).toBe(true)
    expect(state.orders.value).toEqual([])
    expect(mocks.feedback).toHaveBeenCalledExactlyOnceWith(error, '載入失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
    expect(mocks.error).not.toHaveBeenCalled()
    await state.fetchOrders()
    expect(state.loadError.value).toBe(false)
    expect(state.orders.value).toHaveLength(1)
    unmount()
  })

  it('空清單不視為錯誤，業務失敗則可重試', async (): Promise<void> => {
    mocks.list.mockResolvedValueOnce(createOrderPage())
    const { state, unmount } = await mountList()
    expect(state.loadError.value).toBe(false)
    expect(state.total.value).toBe(0)
    mocks.list.mockResolvedValueOnce({ result: false, message: '暫時無法載入' })
    await state.fetchOrders()
    expect(state.loadError.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('暫時無法載入')
    unmount()
  })

  it('快速篩選時較舊回應不覆蓋最新結果', async (): Promise<void> => {
    const pending = createDeferred<ApiResponse<PaginatedData<OrderListRead>>>()
    mocks.list.mockReturnValueOnce(pending.promise)
    const { state, unmount } = await mountList()
    expect(state.isLoading.value).toBe(true)
    const paid = createOrderListItem({ status: 'paid', order_number: 'paid-order' })
    mocks.list.mockResolvedValueOnce(createOrderPage([paid]))
    state.setStatus('paid')
    await flushPromises()
    pending.resolve(createOrderPage([createOrderListItem()]))
    await flushPromises()
    expect(state.orders.value).toEqual([paid])
    expect(state.isLoading.value).toBe(false)
    unmount()
  })
})
