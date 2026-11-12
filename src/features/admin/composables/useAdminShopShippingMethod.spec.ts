import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import {
  useAdminShopShippingMethod,
  type UseAdminShopShippingMethodReturn,
} from './useAdminShopShippingMethod'
import type { AdminShippingMethod } from '../types'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
}))
vi.mock('../api', () => ({ adminShopShippingMethodAPI: mocks }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

const method: AdminShippingMethod = {
  id: 8,
  name: '冷凍宅配',
  kind: 'home_delivery',
  store_brand: null,
  fee: 150,
  free_shipping_threshold: 1200,
  sort_order: 2,
  is_active: true,
}
const { id: methodId, ...payload } = method

function mountComposable(): UseAdminShopShippingMethodReturn {
  let state!: UseAdminShopShippingMethodReturn
  mount(
    defineComponent({
      setup() {
        state = useAdminShopShippingMethod()
        return () => null
      },
    }),
  )
  return state
}

async function readyState(): Promise<UseAdminShopShippingMethodReturn> {
  const state = mountComposable()
  await flushPromises()
  mocks.list.mockClear()
  return state
}

enableAutoUnmount(afterEach)

describe('useAdminShopShippingMethod', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.list.mockResolvedValue({ result: true, data: [method] })
    mocks.create.mockResolvedValue({ result: true, data: method })
    mocks.update.mockResolvedValue({ result: true, data: method })
    mocks.delete.mockResolvedValue({ result: true })
  })

  it('掛載時載入全部貨運方式，保留後端排序與停用項目，完成才解除 loading', async () => {
    let resolveList!: (response: { result: boolean; data: AdminShippingMethod[] }) => void
    mocks.list.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveList = resolve
      }),
    )
    const state = mountComposable()
    expect(state.isLoading.value).toBe(true)
    expect(mocks.list).toHaveBeenCalledWith()
    const methods = [method, { ...method, id: 9, sort_order: 4, is_active: false }]
    resolveList({ result: true, data: methods })
    await flushPromises()
    expect(state.isLoading.value).toBe(false)
    expect(state.shippingMethods.value).toEqual(methods)
    expect(state.loadError.value).toBe(false)
  })

  it.each([undefined, '權限不足'])(
    '清單語意失敗保留資料並提示，重試成功解除錯誤：%s',
    async (message: string | undefined) => {
      const state = await readyState()
      mocks.list.mockResolvedValueOnce({ result: false, message })
      await state.fetchShippingMethods()
      expect(mocks.error).toHaveBeenCalledWith(message ?? '貨運方式載入失敗')
      expect(state.shippingMethods.value).toEqual([method])
      expect(state.loadError.value).toBe(true)
      expect(state.isLoading.value).toBe(false)
      await state.fetchShippingMethods()
      expect(state.loadError.value).toBe(false)
    },
  )

  it('清單 404 補單一提示並設定錯誤狀態，不顯示空資料', async () => {
    mocks.list.mockRejectedValueOnce(
      new AppError({ message: '找不到資源', code: 'RES_NOT_FOUND', status: 404, handled: false }),
    )
    const state = mountComposable()
    await flushPromises()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('找不到資源')
    expect(state.loadError.value).toBe(true)
    expect(state.isLoading.value).toBe(false)
  })

  it('新增、更新與 inline toggle 成功後提示並重讀，清除免運門檻送 null', async () => {
    const state = await readyState()
    expect(await state.createShippingMethod(payload)).toBe(true)
    expect(await state.updateShippingMethod(methodId, { free_shipping_threshold: null })).toBe(true)
    expect(await state.updateShippingMethod(methodId, { is_active: false })).toBe(true)
    expect(mocks.create).toHaveBeenCalledWith(payload)
    expect(mocks.update).toHaveBeenCalledWith(8, { free_shipping_threshold: null })
    expect(mocks.update).toHaveBeenLastCalledWith(8, { is_active: false })
    expect(mocks.success.mock.calls).toEqual([
      ['貨運方式已新增'],
      ['貨運方式已更新'],
      ['貨運方式已更新'],
    ])
    expect(mocks.list).toHaveBeenCalledTimes(3)
  })

  it.each([undefined, '種類與品牌不一致'])(
    '寫入語意失敗顯示訊息、不重讀並可重試：%s',
    async (message: string | undefined) => {
      const state = await readyState()
      mocks.create.mockResolvedValueOnce({ result: false, message })
      expect(await state.createShippingMethod(payload)).toBe(false)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message ?? '新增貨運方式失敗')
      expect(mocks.list).not.toHaveBeenCalled()
      expect(state.isSubmitting.value).toBe(false)
      expect(await state.createShippingMethod(payload)).toBe(true)
    },
  )

  it.each([
    ['SHOP_SHIPPING_FIELDS_INVALID', 400, true],
    ['VALIDATION_ERROR', 422, true],
    ['RES_NOT_FOUND', 404, false],
  ] as const)('%s 沿用全域錯誤回饋，僅未處理錯誤補 toast', async (code, status, handled) => {
    const state = await readyState()
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '請檢查貨運方式資料', code, status, handled }),
    )
    expect(await state.updateShippingMethod(8, payload)).toBe(false)
    expect(mocks.error).toHaveBeenCalledTimes(handled ? 0 : 1)
    if (!handled) expect(mocks.error).toHaveBeenCalledWith('請檢查貨運方式資料')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
    expect(state.isSubmitting.value).toBe(false)
  })

  it('寫入與重讀期間阻止重複送出，重讀失敗仍回報寫入成功', async () => {
    const state = await readyState()
    let resolveCreate!: (response: { result: boolean }) => void
    mocks.create.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCreate = resolve
      }),
    )
    const pending = state.createShippingMethod(payload)
    expect(state.isSubmitting.value).toBe(true)
    expect(await state.updateShippingMethod(8, { is_active: false })).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    mocks.list.mockResolvedValueOnce({ result: false })
    resolveCreate({ result: true })
    expect(await pending).toBe(true)
    expect(state.isSubmitting.value).toBe(false)
    expect(state.loadError.value).toBe(true)
  })

  it('刪除確認說明軟刪除與過往訂單不受影響，成功後重讀', async () => {
    const state = await readyState()
    expect(await state.deleteShippingMethod(method)).toBe(true)
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.stringContaining('過往訂單不受影響'),
      '刪除確認',
      expect.any(Object),
    )
    expect(mocks.confirm.mock.calls[0]?.[0]).toContain('軟刪除')
    expect(mocks.delete).toHaveBeenCalledWith(8)
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('刪除成功')
    expect(mocks.list).toHaveBeenCalledOnce()
  })

  it.each(['cancel', 'close'])('取消刪除 %s 不呼叫 API', async (action: string) => {
    const state = await readyState()
    mocks.confirm.mockRejectedValueOnce(action)
    expect(await state.deleteShippingMethod(method)).toBe(false)
    expect(mocks.delete).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it.each([undefined, '貨運方式不存在'])(
    '刪除語意失敗提示一次且不重讀：%s',
    async (message: string | undefined) => {
      const state = await readyState()
      mocks.delete.mockResolvedValueOnce({ result: false, message })
      expect(await state.deleteShippingMethod(method)).toBe(false)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message ?? '刪除貨運方式失敗')
      expect(mocks.success).not.toHaveBeenCalled()
      expect(mocks.list).not.toHaveBeenCalled()
    },
  )

  it('刪除 404 補單一錯誤提示', async () => {
    const state = await readyState()
    mocks.delete.mockRejectedValueOnce(
      new AppError({
        message: '貨運方式不存在',
        code: 'RES_NOT_FOUND',
        status: 404,
        handled: false,
      }),
    )
    expect(await state.deleteShippingMethod(method)).toBe(false)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('貨運方式不存在')
    expect(mocks.list).not.toHaveBeenCalled()
  })
})
