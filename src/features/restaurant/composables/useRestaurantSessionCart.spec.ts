import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { cart, emptyCarts, oneCart } from '../test/cartFixtures'
import {
  useRestaurantSessionCart,
  type UseRestaurantSessionCartReturn,
} from './useRestaurantSessionCart'

const mocks = vi.hoisted(() => ({ list: vi.fn(), put: vi.fn(), error: vi.fn() }))
vi.mock('../api', () => ({
  restaurantCartAPI: { listMine: mocks.list, setItemQuantity: mocks.put },
}))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
const initialTime = Date.parse('2026-11-04T02:00:00Z')
let now = ref(initialTime)
let id = ref<number | null>(18)
let notFound = ref(false)
let reload: () => Promise<void>
let api: UseRestaurantSessionCartReturn
async function setup(): Promise<void> {
  mount(
    defineComponent({
      setup() {
        api = useRestaurantSessionCart(id, { now, reloadMenu: reload, menuNotFound: notFound })
        return () => h('div')
      },
    }),
  )
  await flushPromises()
}
function failure(status: number, handled = false): AppError {
  return new AppError({
    status,
    handled,
    code: status === 404 ? 'RES_NOT_FOUND' : 'RES_CONFLICT',
    message: status === 404 ? '這道菜色不在此訂購餐次中' : '可用量不足，目前最多可選 1 份',
  })
}
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  now = ref(initialTime)
  id = ref(18)
  notFound = ref(false)
  reload = vi.fn().mockResolvedValue(undefined)
  mocks.list.mockResolvedValue({ result: true, data: oneCart })
  mocks.put.mockResolvedValue({ result: true, data: cart })
})
afterEach(() => vi.useRealTimers())

describe('useRestaurantSessionCart', () => {
  it('加入成功更新伺服器購物車並重讀菜單（M2、M3）', async () => {
    mocks.list.mockResolvedValueOnce({ result: true, data: emptyCarts })
    await setup()
    expect(api.cart.value).toBeNull()
    expect(await api.setQuantity(31, 1)).toBe(true)
    expect(mocks.put).toHaveBeenCalledExactlyOnceWith(18, 31, { quantity: 1 })
    expect(api.cart.value).toEqual(cart)
    expect(api.data.value?.total_quantity).toBe(2)
    expect(reload).toHaveBeenCalledOnce()
  })
  it('送出期間拒絕其他 PUT，完成前不解鎖（M3）', async () => {
    await setup()
    let finish!: (value: { result: boolean; data: typeof cart }) => void
    mocks.put.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const pending = api.setQuantity(31, 3)
    expect(api.isSubmitting.value).toBe(true)
    expect(await api.setQuantity(32, 1)).toBe(false)
    expect(mocks.put).toHaveBeenCalledOnce()
    finish({ result: true, data: cart })
    await pending
    expect(api.isSubmitting.value).toBe(false)
    expect(api.controlVersion.value).toBe(1)
    expect(api.cart.value?.expires_at).toBe(cart.expires_at)
  })
  it('最後一項設 0 移除購物車，之後可建立新的（M5）', async () => {
    await setup()
    mocks.put.mockResolvedValueOnce({ result: true, data: null })
    expect(await api.setQuantity(31, 0)).toBe(true)
    expect(api.cart.value).toBeNull()
    expect(api.data.value?.active_cart_count).toBe(0)
    expect(await api.setQuantity(31, 1)).toBe(true)
    expect(api.cart.value).toEqual(cart)
  })
  it('409 由全域顯示一次並重新讀購物車及菜單（M7）', async () => {
    await setup()
    mocks.put.mockRejectedValueOnce(failure(409, true))
    expect(await api.setQuantity(31, 3)).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(reload).toHaveBeenCalledOnce()
    expect(api.cart.value?.items[0]?.quantity).toBe(2)
    expect(api.controlVersion.value).toBe(1)
  })
  it('404 菜單不存在時不補提示（M17）', async () => {
    reload = vi.fn().mockImplementation(async () => {
      notFound.value = true
    })
    await setup()
    mocks.put.mockRejectedValueOnce(failure(404))
    expect(await api.setQuantity(31, 3)).toBe(false)
    expect(notFound.value).toBe(true)
    expect(mocks.error).not.toHaveBeenCalled()
  })
  it('404 菜單仍存在時顯示後端訊息一次並重讀（M18）', async () => {
    await setup()
    mocks.put.mockRejectedValueOnce(failure(404))
    expect(await api.setQuantity(31, 3)).toBe(false)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('這道菜色不在此訂購餐次中')
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(reload).toHaveBeenCalledOnce()
  })
  it('到期只重讀一次，成功再次加入後清除到期提示（M13）', async () => {
    await setup()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(cart.expires_at))
    mocks.list.mockResolvedValue({ result: true, data: emptyCarts })
    now.value = Date.now()
    await vi.advanceTimersByTimeAsync(0)
    expect(api.expired.value).toBe(true)
    expect(api.cart.value).toBeNull()
    expect(mocks.list).toHaveBeenCalledTimes(2)
    now.value += 1000
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    const newCart = { ...cart, id: 103, expires_at: '2026-11-04T02:40:00Z' }
    mocks.put.mockResolvedValue({ result: true, data: newCart })
    expect(await api.setQuantity(31, 1)).toBe(true)
    expect(api.expired.value).toBe(false)
  })
  it('其他餐次的購物車到期也重讀上限，不顯示本餐次到期提示', async () => {
    id.value = 19
    await setup()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(cart.expires_at))
    mocks.list.mockResolvedValue({ result: true, data: emptyCarts })
    now.value = Date.now()
    await vi.advanceTimersByTimeAsync(0)
    expect(api.expired.value).toBe(false)
    expect(api.data.value?.active_cart_count).toBe(0)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(reload).toHaveBeenCalledOnce()
  })
  it('讀取失敗後停用修改，可重試', async () => {
    mocks.list.mockRejectedValueOnce(new Error('offline'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await setup()
    expect(api.loadError.value).toBe(true)
    expect(await api.setQuantity(31, 1)).toBe(false)
    await api.fetchData()
    expect(api.loadError.value).toBe(false)
    expect(log).toHaveBeenCalledOnce()
    log.mockRestore()
  })
})
