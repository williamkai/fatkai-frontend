import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import type { ShippingAddressRead, ShippingMethodPublicRead } from '../types'
import {
  createDeferred,
  createResponse,
  createSelectedStore,
  createShippingAddress,
  createShippingMethod,
} from '../test/fixtures'
import { useShopShippingAddress, type UseShopShippingAddressReturn } from './useShopShippingAddress'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  confirm: vi.fn(),
  feedback: vi.fn(),
  unexpected: vi.fn(),
}))
vi.mock('../api', () => ({ shopShippingAddressAPI: mocks }))
vi.mock('element-plus', () => ({ ElMessageBox: { confirm: mocks.confirm } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.feedback,
  showUnexpectedErrorToast: mocks.unexpected,
}))
enableAutoUnmount(afterEach)
beforeEach((): void => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue(createResponse([createShippingAddress()]))
  mocks.create.mockResolvedValue(createResponse(createShippingAddress({ id: 3 })))
  mocks.update.mockResolvedValue(createResponse(createShippingAddress()))
  mocks.delete.mockResolvedValue(createResponse(true))
  mocks.confirm.mockResolvedValue('confirm')
})
function setup(): {
  state: UseShopShippingAddressReturn
  method: ReturnType<typeof ref<ShippingMethodPublicRead | null>>
  unmount: () => void
} {
  const method = ref<ShippingMethodPublicRead | null>(null)
  let state!: UseShopShippingAddressReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopShippingAddress(computed(() => method.value))
        return () => h('div')
      },
    }),
  )
  return { state, method, unmount: (): void => wrapper.unmount() }
}

describe('useShopShippingAddress', (): void => {
  it('按種類與品牌載入，預選預設；切換方法立即清除舊地址', async (): Promise<void> => {
    const { state, method } = setup()
    expect(mocks.list).not.toHaveBeenCalled()
    method.value = createShippingMethod()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({ kind: 'home_delivery' })
    expect(state.selectedAddressId.value).toBe(2)
    method.value = createShippingMethod({ id: 3, kind: 'store_pickup', store_brand: 'family_mart' })
    expect(state.selectedAddressId.value).toBeNull()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      kind: 'store_pickup',
      store_brand: 'family_mart',
    })
  })
  it('舊查詢與離頁後的失敗不污染新選擇', async (): Promise<void> => {
    const pending = createDeferred<ApiResponse<ShippingAddressRead[]>>()
    mocks.list.mockReturnValueOnce(pending.promise)
    const { state, method, unmount } = setup()
    method.value = createShippingMethod()
    method.value = createShippingMethod({ id: 3, kind: 'store_pickup', store_brand: 'family_mart' })
    await flushPromises()
    pending.resolve(createResponse([createShippingAddress({ id: 99 })]))
    await flushPromises()
    expect(state.selectedAddressId.value).toBe(2)
    const failed = createDeferred<ApiResponse<ShippingAddressRead[]>>()
    mocks.list.mockReturnValueOnce(failed.promise)
    const waiting = state.reload()
    unmount()
    failed.reject(new Error('old'))
    await waiting
    expect(mocks.feedback).not.toHaveBeenCalled()
  })
  it('新增後重新載入並選取新資料，宅配編輯不傳 kind 或門市欄位', async (): Promise<void> => {
    const { state, method } = setup()
    method.value = createShippingMethod()
    await flushPromises()
    const { id: _id, ...data } = createShippingAddress()
    state.openCreate()
    mocks.list.mockResolvedValueOnce(
      createResponse([createShippingAddress({ id: 3 }), createShippingAddress()]),
    )
    await state.save(data)
    expect(state.editorVisible.value).toBe(false)
    expect(state.selectedAddressId.value).toBe(3)
    state.openEdit(createShippingAddress())
    await state.save({ ...data, city: '新北市' })
    expect(mocks.update).toHaveBeenLastCalledWith(2, {
      recipient_name: '王小明',
      recipient_phone: '0912345678',
      postal_code: '100',
      city: '新北市',
      district: '中正區',
      address_line: '測試路 1 號',
      is_default: true,
    })
    expect(_id).toBe(2)
  })
  it('門市新增保留回傳資料，編輯僅更改姓名手機', async (): Promise<void> => {
    const { state, method } = setup()
    method.value = createShippingMethod({ kind: 'store_pickup', store_brand: 'seven_eleven' })
    await flushPromises()
    const store = createSelectedStore()
    state.openStore(store)
    expect(state.pickedStore.value).toEqual(store)
    const address = createShippingAddress({
      kind: 'store_pickup',
      postal_code: null,
      city: null,
      district: null,
      address_line: null,
      ...store,
    })
    state.openEdit(address)
    const { id: _id, ...data } = address
    await state.save({ ...data, recipient_name: '新名字' })
    expect(mocks.update).toHaveBeenLastCalledWith(_id, {
      recipient_name: '新名字',
      recipient_phone: '0912345678',
    })
  })
  it('地址上限顯示刪除提示，保留表單；404 重新載入', async (): Promise<void> => {
    const { state, method } = setup()
    method.value = createShippingMethod()
    await flushPromises()
    state.openCreate()
    const { id: _id, ...data } = createShippingAddress()
    mocks.create.mockRejectedValueOnce(
      new AppError({ code: 'SHOP_ADDRESS_LIMIT', message: 'limit', status: 409, handled: true }),
    )
    await state.save(data)
    expect(state.notice.value).toContain('請先刪除一筆')
    expect(state.editorVisible.value).toBe(true)
    mocks.create.mockRejectedValueOnce(
      new AppError({ code: 'RES_NOT_FOUND', message: 'gone', status: 404, handled: false }),
    )
    mocks.list.mockResolvedValueOnce(createResponse([]))
    await state.save(data)
    expect(state.selectedAddressId.value).toBeNull()
    expect(state.notice.value).toContain('已變更或失效')
    expect(_id).toBe(2)
  })
  it('刪除需確認，取消不發請求；設為預設只更新 is_default', async (): Promise<void> => {
    const { state, method } = setup()
    method.value = createShippingMethod()
    await flushPromises()
    mocks.confirm.mockRejectedValueOnce('cancel')
    await state.remove(createShippingAddress())
    expect(mocks.delete).not.toHaveBeenCalled()
    await state.setDefault(createShippingAddress())
    expect(mocks.update).toHaveBeenCalledWith(2, { is_default: true })
    await state.remove(createShippingAddress())
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith(2)
  })
})
