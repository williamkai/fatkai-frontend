import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { cart, emptyCarts, twoCarts } from '../test/cartFixtures'
import { useMyCarts, type UseMyCartsReturn } from './useMyCarts'

const mocks = vi.hoisted(() => ({ list: vi.fn(), error: vi.fn() }))
vi.mock('../api', () => ({ restaurantCartAPI: { listMine: mocks.list } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
enableAutoUnmount(afterEach)
let now = ref(Date.parse('2026-11-04T02:00:00Z'))
let api: UseMyCartsReturn
async function setup(silent = false): Promise<void> {
  mount(
    defineComponent({
      setup() {
        api = useMyCarts(now, { silent })
        return () => h('div')
      },
    }),
  )
  await flushPromises()
}
beforeEach(() => {
  vi.resetAllMocks()
  now = ref(Date.parse('2026-11-04T02:00:00Z'))
  mocks.list.mockResolvedValue({ result: true, data: twoCarts })
})
afterEach(() => vi.useRealTimers())
describe('useMyCarts', () => {
  it('載入我的購物車並保留後端排序（M14）', async () => {
    await setup()
    expect(api.data.value).toEqual(twoCarts)
    expect(api.isLoading.value).toBe(false)
  })
  it('到期的多台車合併重讀，同一台不重複觸發（M13、M16）', async () => {
    await setup()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(cart.expires_at))
    now.value = Date.now()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    now.value += 1000
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    mocks.list.mockResolvedValue({ result: true, data: emptyCarts })
    await api.fetchData()
    expect(api.data.value?.carts).toEqual([])
  })
  it('讀取錯誤可重試；靜默模式不額外提示', async () => {
    mocks.list.mockRejectedValueOnce(
      new AppError({ status: 500, code: 'UNKNOWN', message: '失敗', handled: false }),
    )
    await setup(true)
    expect(api.loadError.value).toBe(true)
    expect(mocks.error).not.toHaveBeenCalled()
    await api.fetchData()
    expect(api.loadError.value).toBe(false)
  })
  it('較晚返回的舊讀取不能覆蓋新的購物車狀態', async () => {
    await setup()
    let finish!: (value: { result: boolean; data: typeof twoCarts }) => void
    mocks.list.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const oldRequest = api.fetchData()
    mocks.list.mockResolvedValueOnce({ result: true, data: emptyCarts })
    await api.fetchData()
    finish({ result: true, data: twoCarts })
    await oldRequest
    expect(api.data.value).toEqual(emptyCarts)
    expect(api.isLoading.value).toBe(false)
  })
})
