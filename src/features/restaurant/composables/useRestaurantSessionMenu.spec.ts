import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { customerMenu } from '../test/customerMenuFixtures'
import {
  useRestaurantSessionMenu,
  type UseRestaurantSessionMenuReturn,
} from './useRestaurantSessionMenu'

const mocks = vi.hoisted(() => ({ getMenu: vi.fn(), error: vi.fn(), replace: vi.fn() }))
vi.mock('../api', () => ({ restaurantSessionAPI: { getMenu: mocks.getMenu } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
const route = reactive<{ name: string; params: { id?: string } }>({
  name: 'restaurant-session-menu',
  params: { id: '18' },
})
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ replace: mocks.replace }),
}))

async function setup(): Promise<UseRestaurantSessionMenuReturn> {
  let api: UseRestaurantSessionMenuReturn | undefined
  mount(
    defineComponent({
      setup() {
        api = useRestaurantSessionMenu()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}

function failure(status: number, handled = false): AppError {
  return new AppError({
    status,
    handled,
    code: status === 404 ? 'RES_NOT_FOUND' : 'UNKNOWN',
    message: status === 404 ? '訂購餐次不存在或未開放' : '伺服器錯誤',
  })
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  route.name = 'restaurant-session-menu'
  route.params.id = '18'
  mocks.getMenu.mockResolvedValue({ result: true, data: customerMenu })
  mocks.replace.mockResolvedValue(undefined)
})
afterEach(() => vi.restoreAllMocks())

describe('useRestaurantSessionMenu', () => {
  it('讀取菜單，原樣保留餐次及菜色順序（L5、L7、L8）', async () => {
    const api = await setup()
    expect(mocks.getMenu).toHaveBeenCalledExactlyOnceWith(18)
    expect(api.menu.value).toEqual(customerMenu)
    expect(api.isLoading.value).toBe(false)
    expect(api.loadError.value).toBe(false)
  })

  it('背景重讀保留舊畫面，404 則切換到不存在狀態（M17）', async () => {
    const api = await setup()
    let reject!: (reason: unknown) => void
    mocks.getMenu.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    const pending = api.reload()
    expect(api.menu.value).toEqual(customerMenu)
    expect(api.isLoading.value).toBe(false)
    reject(failure(404))
    await pending
    expect(api.menu.value).toBeNull()
    expect(api.notFound.value).toBe(true)
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('背景重讀發生一般錯誤仍保留菜單並只提示一次', async () => {
    const api = await setup()
    mocks.getMenu.mockRejectedValueOnce(failure(500))
    await api.reload()
    expect(api.menu.value).toEqual(customerMenu)
    expect(api.loadError.value).toBe(false)
    expect(mocks.error).toHaveBeenCalledOnce()
  })

  it('404 只顯示頁面狀態，不補提示；重試可恢復（L9）', async () => {
    mocks.getMenu.mockRejectedValueOnce(failure(404))
    const api = await setup()
    expect(api.notFound.value).toBe(true)
    expect(api.loadError.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
    await api.fetchData()
    expect(api.notFound.value).toBe(false)
    expect(api.menu.value).toEqual(customerMenu)
  })

  it.each([false, true])(
    '500 錯誤 handled=%s 時總共只有一則提示，並可重試（L11）',
    async (handled) => {
      mocks.getMenu.mockRejectedValueOnce(failure(500, handled))
      if (handled) mocks.error('伺服器錯誤')
      const api = await setup()
      expect(api.loadError.value).toBe(true)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith('伺服器錯誤')
      await api.fetchData()
      expect(api.loadError.value).toBe(false)
      expect(api.menu.value).toEqual(customerMenu)
    },
  )

  it('網路錯誤使用中文備援訊息；非 AppError 記錄並提示（L11）', async () => {
    mocks.getMenu.mockRejectedValueOnce(
      new AppError({ status: 0, code: 'UNKNOWN', message: 'Network Error', handled: false }),
    )
    const api = await setup()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('讀取餐次菜單失敗')
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.getMenu.mockRejectedValueOnce(new Error('unexpected'))
    await api.fetchData()
    expect(log).toHaveBeenCalledTimes(1)
    expect(mocks.error).toHaveBeenCalledTimes(2)
    expect(api.loadError.value).toBe(true)
  })

  it('不成功的回應顯示錯誤並可重試', async () => {
    mocks.getMenu.mockResolvedValueOnce({ result: false, message: '讀取失敗' })
    const api = await setup()
    expect(api.loadError.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('讀取失敗')
    await api.fetchData()
    expect(api.menu.value).toEqual(customerMenu)
  })

  it('路由改變時丟棄較晚回來的舊結果，舊失敗也不補提示', async () => {
    let rejectOld!: (reason: unknown) => void
    mocks.getMenu.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectOld = reject
      }),
    )
    const api = await setup()
    mocks.getMenu.mockResolvedValueOnce({ result: true, data: { ...customerMenu, id: 19 } })
    route.params.id = '19'
    await flushPromises()
    expect(api.menu.value?.id).toBe(19)
    rejectOld(failure(500))
    await flushPromises()
    expect(api.menu.value?.id).toBe(19)
    expect(api.loadError.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('路由改變後舊的成功回應不能覆蓋新的菜單', async () => {
    let finishOld!: (value: { result: boolean; data: typeof customerMenu }) => void
    mocks.getMenu.mockReturnValueOnce(
      new Promise((resolve) => {
        finishOld = resolve
      }),
    )
    const api = await setup()
    mocks.getMenu.mockResolvedValueOnce({ result: true, data: { ...customerMenu, id: 19 } })
    route.params.id = '19'
    await flushPromises()
    finishOld({ result: true, data: customerMenu })
    await flushPromises()
    expect(api.menu.value?.id).toBe(19)
    expect(api.isLoading.value).toBe(false)
  })

  it('同頁切換到無效 ID 時返回列表，且不呼叫 API（L10）', async () => {
    const api = await setup()
    route.params.id = '0'
    await flushPromises()
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'restaurant-sessions', replace: true })
    expect(mocks.getMenu).toHaveBeenCalledTimes(1)
    expect(api.menu.value).toBeNull()
  })

  it('離開菜單頁到別的功能時不重讀，也不把導覽拉回列表', async () => {
    const api = await setup()
    route.name = 'finance'
    route.params.id = undefined
    await flushPromises()
    expect(mocks.replace).not.toHaveBeenCalled()
    expect(mocks.getMenu).toHaveBeenCalledTimes(1)
    expect(api.menu.value).toEqual(customerMenu)
  })

  it('卸載後忽略尚未完成的請求', async () => {
    let finish!: (value: { result: boolean; data: typeof customerMenu }) => void
    mocks.getMenu.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    let api: UseRestaurantSessionMenuReturn | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          api = useRestaurantSessionMenu()
          return () => h('div')
        },
      }),
    )
    wrapper.unmount()
    finish({ result: true, data: customerMenu })
    await flushPromises()
    expect(api?.menu.value).toBeNull()
  })
})
