import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { customerDinner, customerSession, customerSessionPage } from '../test/customerMenuFixtures'
import { useRestaurantSessions, type UseRestaurantSessionsReturn } from './useRestaurantSessions'

const mocks = vi.hoisted(() => ({ list: vi.fn(), error: vi.fn() }))
vi.mock('../api', () => ({ restaurantSessionAPI: { list: mocks.list } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

async function setup(): Promise<UseRestaurantSessionsReturn> {
  let api: UseRestaurantSessionsReturn | undefined
  mount(
    defineComponent({
      setup() {
        api = useRestaurantSessions()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  mocks.list.mockResolvedValue(customerSessionPage([customerSession, customerDinner]))
})

describe('useRestaurantSessions', () => {
  it('載入每頁 20 筆，保留伺服器順序（L3）', async () => {
    const api = await setup()
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith({ page: 1, per_page: 20 })
    expect(api.sessions.value).toEqual([customerSession, customerDinner])
    expect(api.loadError.value).toBe(false)
  })

  it('切到第二頁，沿用伺服器順序與分頁參數（L12）', async () => {
    mocks.list.mockResolvedValueOnce(customerSessionPage([customerSession], 21))
    const api = await setup()
    mocks.list.mockResolvedValueOnce(customerSessionPage([customerDinner], 21, 2))
    api.changePage(2)
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({ page: 2, per_page: 20 })
    expect(api.sessions.value).toEqual([customerDinner])
    expect(api.total.value).toBe(21)
  })

  it('失敗一則提示並顯示錯誤，重試後恢復（L11）', async () => {
    mocks.list.mockRejectedValueOnce(
      new AppError({ status: 500, code: 'UNKNOWN', message: '伺服器錯誤', handled: false }),
    )
    const api = await setup()
    expect(api.loadError.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('伺服器錯誤')
    await api.fetchData()
    expect(api.loadError.value).toBe(false)
    expect(api.sessions.value).toEqual([customerSession, customerDinner])
  })

  it('空列表不顯示錯誤（L4）', async () => {
    mocks.list.mockResolvedValueOnce(customerSessionPage([]))
    const api = await setup()
    expect(api.sessions.value).toEqual([])
    expect(api.loadError.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
  })
})
