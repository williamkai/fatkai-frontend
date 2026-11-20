import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import {
  createDeferred,
  createOrder,
  createOrderListItem,
  createResponse,
} from '@/features/shop/test/fixtures'
import type { ApiResponse } from '@/core/types'
import type { AdminShopOrderDetail, AdminShopOrderQueryParams } from '../types'
import { useAdminShopOrders, type UseAdminShopOrdersReturn } from './useAdminShopOrders'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  ship: vi.fn(),
  complete: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  confirm: vi.fn(),
}))
vi.mock('../api', () => ({ adminShopOrderAPI: mocks }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error, warning: mocks.warning },
  ElMessageBox: { confirm: mocks.confirm },
}))

const row = { ...createOrderListItem({ status: 'paid' }), user_id: 7 }
const order: AdminShopOrderDetail = { ...createOrder({ status: 'paid' }), user_id: 7, payments: [] }
const shipped: AdminShopOrderDetail = {
  ...order,
  fulfilment_status: 'shipped',
  tracking_number: 'TW123',
  shipped_at: '2026-11-12T03:00:00Z',
}

function mountState(): { state: UseAdminShopOrdersReturn; wrapper: ReturnType<typeof mount> } {
  let state!: UseAdminShopOrdersReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useAdminShopOrders()
        return () => h('div')
      },
    }),
  )
  return { state, wrapper }
}
function apiError(code: string, handled = false): AppError {
  // 刻意使用相同的 HTTP status，驗證只依 code 分支。
  return new AppError({ code, message: 'API 訊息', status: 409, handled })
}
enableAutoUnmount(afterEach)

describe('useAdminShopOrders', (): void => {
  beforeEach((): void => {
    vi.resetAllMocks()
    mocks.list.mockImplementation((params: AdminShopOrderQueryParams) =>
      Promise.resolve(
        createResponse({
          items: [row],
          total: 1,
          page: params.page,
          per_page: params.per_page,
          total_pages: 1,
        }),
      ),
    )
    mocks.get.mockResolvedValue(createResponse(order))
    mocks.ship.mockResolvedValue(createResponse(shipped))
    mocks.complete.mockResolvedValue(createResponse({ ...shipped, fulfilment_status: 'completed' }))
    mocks.confirm.mockResolvedValue('confirm')
  })

  it('掛載使用 useBaseList 載入與分頁，提交搜尋才套用大寫英數前綴並重設頁碼', async (): Promise<void> => {
    const { state } = mountState()
    await flushPromises()
    expect(state.orders.value).toEqual([row])
    expect(state.total.value).toBe(1)
    state.changePage(3)
    await flushPromises()
    expect(state.queryParams.page).toBe(3)
    state.updateOrderNumberSearch('ab-12 中文!')
    expect(state.orderNumberSearch.value).toBe('AB12')
    expect(state.queryParams.order_number).toBeUndefined()
    state.queryParams.status = 'paid'
    state.queryParams.fulfilment_status = 'unfulfilled'
    state.handleSearch()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 20,
      status: 'paid',
      fulfilment_status: 'unfulfilled',
      order_number: 'AB12',
    })
    state.updateOrderNumberSearch('a'.repeat(40))
    expect(state.orderNumberSearch.value).toHaveLength(32)
    state.updateOrderNumberSearch('')
    state.handleSearch()
    expect(state.queryParams.order_number).toBeUndefined()
  })

  it('清單失敗與空資料分開，重試後解除錯誤', async (): Promise<void> => {
    mocks.list.mockRejectedValueOnce(apiError('RES_NOT_FOUND'))
    const { state } = mountState()
    await flushPromises()
    expect(state.loadError.value).toBe(true)
    expect(state.orders.value).toEqual([])
    await state.fetchData()
    expect(state.loadError.value).toBe(false)
    expect(state.orders.value).toHaveLength(1)
  })

  it('明細失敗清除舊資料並可重試；全域處理過的錯誤不重複提示', async (): Promise<void> => {
    const { state } = mountState()
    mocks.get.mockRejectedValueOnce(apiError('RES_NOT_FOUND', true))
    await state.openDetail(row)
    expect(state.isDetailVisible.value).toBe(true)
    expect(state.detailLoadError.value).toBe(true)
    expect(state.detail.value).toBeNull()
    expect(mocks.error).not.toHaveBeenCalled()
    await state.reloadDetail()
    expect(state.detailLoadError.value).toBe(false)
    expect(state.detail.value).toEqual(order)
  })

  it('快速開啟 A、B 與關閉時忽略過期明細回應', async (): Promise<void> => {
    const a = createDeferred<ApiResponse<AdminShopOrderDetail>>()
    const b = createDeferred<ApiResponse<AdminShopOrderDetail>>()
    mocks.get.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const { state } = mountState()
    const first = state.openDetail(row)
    const second = state.openDetail({ ...row, order_number: 'OPAQUE18ABCD1234567' })
    a.resolve(createResponse(order))
    await first
    expect(state.detail.value).toBeNull()
    expect(state.isLoadingDetail.value).toBe(true)
    state.closeDetail()
    b.resolve(createResponse({ ...order, order_number: 'OPAQUE18ABCD1234567' }))
    await second
    expect(state.isDetailVisible.value).toBe(false)
    expect(state.detail.value).toBeNull()
    expect(state.isLoadingDetail.value).toBe(false)
  })

  it('出貨修剪號碼，成功後更新開啟的明細並重讀清單', async (): Promise<void> => {
    const { state } = mountState()
    await state.openDetail(row)
    state.openShipForm()
    expect(state.isShipFormVisible.value).toBe(true)
    mocks.list.mockClear()
    expect(await state.shipOrder('  TW123  ')).toBe(true)
    expect(mocks.ship).toHaveBeenCalledWith(order.order_number, { tracking_number: 'TW123' })
    expect(state.detail.value).toEqual(shipped)
    expect(state.isShipFormVisible.value).toBe(false)
    expect(mocks.list).toHaveBeenCalledOnce()
    expect(mocks.success).toHaveBeenCalledWith('訂單已出貨')
    expect(state.isSubmitting.value).toBe(false)
  })

  it.each(['', '  ', 'A'.repeat(101)])(
    '出貨拒絕不合法的追蹤號碼：%s',
    async (value: string): Promise<void> => {
      const { state } = mountState()
      await state.openDetail(row)
      expect(await state.shipOrder(value)).toBe(false)
      expect(mocks.ship).not.toHaveBeenCalled()
    },
  )

  it.each(['pending_payment', 'cancelled', 'expired'] as const)(
    '付款狀態 %s 不允許出貨或完成',
    async (status): Promise<void> => {
      mocks.get.mockResolvedValueOnce(createResponse({ ...order, status }))
      const { state } = mountState()
      await state.openDetail(row)
      state.openShipForm()
      expect(state.isShipFormVisible.value).toBe(false)
      expect(await state.shipOrder('TW123')).toBe(false)
      expect(await state.completeOrder()).toBe(false)
      expect(mocks.ship).not.toHaveBeenCalled()
      expect(mocks.complete).not.toHaveBeenCalled()
    },
  )

  it('出貨送出中鎖住重複送出與其他明細，完成後解鎖', async (): Promise<void> => {
    const pending = createDeferred<ApiResponse<AdminShopOrderDetail>>()
    mocks.ship.mockReturnValueOnce(pending.promise)
    const { state } = mountState()
    await state.openDetail(row)
    const first = state.shipOrder('TW123')
    expect(await state.shipOrder('TW999')).toBe(false)
    state.closeDetail()
    await state.openDetail({ ...row, order_number: 'OTHER' })
    expect(state.isDetailVisible.value).toBe(true)
    expect(mocks.get).toHaveBeenCalledOnce()
    pending.resolve(createResponse(shipped))
    await first
    expect(mocks.ship).toHaveBeenCalledOnce()
    expect(state.isSubmitting.value).toBe(false)
  })

  it('完成前確認；取消時不呼叫 API，確認期間也防止重複操作', async (): Promise<void> => {
    mocks.get.mockResolvedValue(createResponse(shipped))
    const { state } = mountState()
    await state.openDetail(row)
    mocks.confirm.mockRejectedValueOnce('cancel')
    expect(await state.completeOrder()).toBe(false)
    expect(mocks.complete).not.toHaveBeenCalled()
    const pending = createDeferred<string>()
    mocks.confirm.mockReturnValueOnce(pending.promise)
    const action = state.completeOrder()
    expect(await state.completeOrder()).toBe(false)
    pending.resolve('confirm')
    expect(await action).toBe(true)
    expect(mocks.complete).toHaveBeenCalledWith(order.order_number)
    expect(state.detail.value?.fulfilment_status).toBe('completed')
    expect(await state.completeOrder()).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('訂單已完成')
  })

  it.each(['ship', 'complete'] as const)(
    '%s 狀態衝突依 code 重讀明細與清單，顯示狀態變更提示且不重複 toast',
    async (action): Promise<void> => {
      const { state } = mountState()
      mocks.get.mockResolvedValueOnce(createResponse(action === 'complete' ? shipped : order))
      await state.openDetail(row)
      mocks.get.mockResolvedValueOnce(
        createResponse({ ...shipped, fulfilment_status: 'completed' }),
      )
      mocks[action].mockRejectedValueOnce(apiError('SHOP_ORDER_STATE_CONFLICT', true))
      mocks.list.mockClear()
      const result =
        action === 'ship' ? await state.shipOrder('TW123') : await state.completeOrder()
      expect(result).toBe(false)
      expect(mocks.get).toHaveBeenCalledTimes(2)
      expect(mocks.list).toHaveBeenCalledOnce()
      expect(state.notice.value).toContain('訂單狀態已變更')
      expect(state.detail.value?.fulfilment_status).toBe('completed')
      expect(mocks.warning).not.toHaveBeenCalled()
      expect(mocks.error).not.toHaveBeenCalled()
    },
  )

  it('HTTP 200 的語意衝突同樣重讀；重讀失敗時保留重試而不保留舊操作', async (): Promise<void> => {
    const { state } = mountState()
    await state.openDetail(row)
    mocks.ship.mockResolvedValueOnce({ result: false, code: 'SHOP_ORDER_STATE_CONFLICT' })
    mocks.get.mockRejectedValueOnce(apiError('RES_NOT_FOUND'))
    expect(await state.shipOrder('TW123')).toBe(false)
    expect(state.detailLoadError.value).toBe(true)
    expect(state.detail.value).toBeNull()
    expect(state.notice.value).toContain('訂單狀態已變更')
    expect(state.isSubmitting.value).toBe(false)
  })

  it('其他 409 不誤判狀態衝突，沿用全域錯誤去重並保留表單供重試', async (): Promise<void> => {
    const { state } = mountState()
    await state.openDetail(row)
    state.openShipForm()
    mocks.ship.mockRejectedValueOnce(apiError('OTHER_CONFLICT', true))
    expect(await state.shipOrder('TW123')).toBe(false)
    expect(mocks.get).toHaveBeenCalledOnce()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(state.notice.value).toContain('操作失敗')
    expect(state.isShipFormVisible.value).toBe(true)
  })

  it('未經全域處理的錯誤只補一則提示', async (): Promise<void> => {
    const { state } = mountState()
    await state.openDetail(row)
    mocks.ship.mockRejectedValueOnce(apiError('RES_NOT_FOUND'))
    await state.shipOrder('TW123')
    expect(mocks.error.mock.calls).toEqual([['API 訊息']])
  })

  it('卸載後忽略出貨回應，不重讀清單或顯示成功訊息', async (): Promise<void> => {
    const pending = createDeferred<ApiResponse<AdminShopOrderDetail>>()
    mocks.ship.mockReturnValueOnce(pending.promise)
    const { state, wrapper } = mountState()
    await state.openDetail(row)
    const action = state.shipOrder('TW123')
    wrapper.unmount()
    mocks.list.mockClear()
    pending.resolve(createResponse(shipped))
    await action
    expect(mocks.list).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
  })
})
