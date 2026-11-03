import { mount, RouterLinkStub } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { cart, emptyCarts } from '../test/cartFixtures'
import { customerEntry, customerMenu } from '../test/customerMenuFixtures'
import type { CartRead, MyCartsRead } from '../types'
import RestaurantSessionMenuView from './RestaurantSessionMenuView.vue'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  put: vi.fn(),
  menu: vi.fn(),
  error: vi.fn(),
  replace: vi.fn(),
}))
vi.mock('../api', () => ({
  restaurantCartAPI: { listMine: mocks.list, setItemQuantity: mocks.put },
  restaurantSessionAPI: { getMenu: mocks.menu },
}))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))
vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => ({ name: 'restaurant-session-menu', params: { id: '18' } }),
    useRouter: () => ({ replace: mocks.replace }),
  }
})
let server: MyCartsRead
const start = Date.parse('2026-11-04T02:00:00Z')
const expiry = '2026-11-04T02:00:05Z'
function response(data: MyCartsRead): { result: true; data: MyCartsRead } {
  return { result: true, data }
}
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}
function setup(): ReturnType<typeof mount> {
  return mount(RestaurantSessionMenuView, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        ElAlert: { props: ['title'], template: '<p role="alert">{{ title }}</p>' },
        ElImage: { template: '<div />' },
        ElButton: {
          props: ['disabled'],
          emits: ['click'],
          template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        ElInputNumber: {
          props: ['modelValue', 'min', 'max', 'disabled'],
          emits: ['change'],
          template:
            '<div><button class="minus" :disabled="disabled || modelValue <= min" @click="$emit(\'change\', modelValue - 1)">−</button><span>{{ modelValue }}</span><button class="plus" :disabled="disabled || modelValue >= max" @click="$emit(\'change\', modelValue + 1)">＋</button></div>',
        },
        ElDrawer: {
          props: ['modelValue', 'direction'],
          emits: ['update:modelValue'],
          template: '<div v-if="modelValue"><slot /></div>',
        },
        BasePageHeader: { props: ['title'], template: '<h1>{{ title }}</h1>' },
        BaseLoading: { props: ['active'], template: '<p v-if="active">讀取中</p>' },
        BaseEmptyState: { props: ['title'], template: '<p>{{ title }}</p>' },
        BaseLoadError: {
          emits: ['retry'],
          template: '<button @click="$emit(\'retry\')">重試</button>',
        },
      },
    },
  })
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(start)
  vi.resetAllMocks()
  server = { ...emptyCarts }
  mocks.list.mockImplementation(async () => response(server))
  mocks.menu.mockImplementation(async () => ({
    result: true,
    data: {
      ...customerMenu,
      items: [{ ...customerEntry, available_qty: 5 - (server.carts[0]?.total_quantity ?? 0) }],
    },
  }))
  mocks.put.mockImplementation(async (_id: number, _entry: number, body: { quantity: number }) => {
    const updated: CartRead | null =
      body.quantity === 0
        ? null
        : {
            ...cart,
            expires_at: expiry,
            items: [{ ...cart.items[0]!, quantity: body.quantity, subtotal: body.quantity * 120 }],
            total_quantity: body.quantity,
            total_amount: body.quantity * 120,
          }
    server = {
      ...emptyCarts,
      carts: updated ? [updated] : [],
      active_cart_count: updated ? 1 : 0,
      total_quantity: body.quantity,
    }
    return { result: true, data: updated }
  })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('菜單購物車完整互動', () => {
  it('加入、增加、減少及移除時同步菜單與購物車（M2、M3、M5）', async () => {
    const wrapper = setup()
    await settle()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '加入')!
      .trigger('click')
    await settle()
    expect(mocks.put).toHaveBeenLastCalledWith(18, 31, { quantity: 1 })
    expect(wrapper.text()).toMatch(/剩 4 份\s*．已選 1 份/)
    expect(wrapper.text()).toContain('已選 1 份．$120')
    await wrapper.get('.plus').trigger('click')
    await settle()
    expect(mocks.put).toHaveBeenLastCalledWith(18, 31, { quantity: 2 })
    await wrapper.get('.minus').trigger('click')
    await settle()
    expect(mocks.put).toHaveBeenLastCalledWith(18, 31, { quantity: 1 })
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '查看購物車')!
      .trigger('click')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '移除')!
      .trigger('click')
    await settle()
    expect(mocks.put).toHaveBeenLastCalledWith(18, 31, { quantity: 0 })
    expect(wrapper.text()).not.toContain('查看購物車')
    expect(wrapper.text()).toContain('加入')
    wrapper.unmount()
  })
  it('跨過截止自動停用增加，但仍可減少（M11、M12）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: '2026-11-04T03:00:00Z' }],
      active_cart_count: 1,
      total_quantity: 2,
    }
    mocks.menu.mockResolvedValue({
      result: true,
      data: { ...customerMenu, order_cutoff_at: '2026-11-04T02:00:02Z', items: [customerEntry] },
    })
    const wrapper = setup()
    await settle()
    expect(wrapper.get('.plus').attributes('disabled')).toBeUndefined()
    await vi.advanceTimersByTimeAsync(2000)
    await nextTick()
    expect(wrapper.text()).toContain('本餐次已停止接單')
    expect(wrapper.get('.plus').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.minus').attributes('disabled')).toBeUndefined()
    await wrapper.get('.minus').trigger('click')
    await settle()
    expect(mocks.put).toHaveBeenLastCalledWith(18, 31, { quantity: 1 })
    wrapper.unmount()
  })
  it('倒數到期立即移除購物車，重新讀取資料（M13）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: expiry }],
      active_cart_count: 1,
      total_quantity: 2,
    }
    const wrapper = setup()
    await settle()
    expect(wrapper.find('.text-red-600').exists()).toBe(true)
    server = { ...emptyCarts }
    await vi.advanceTimersByTimeAsync(5000)
    await nextTick()
    expect(wrapper.text()).not.toContain('查看購物車')
    expect(wrapper.text()).toContain('購物車已到期，保留的份數已釋放')
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(mocks.menu).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
  it('可用量選完後停用加號並顯示原因（M6）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: expiry }],
      active_cart_count: 1,
      total_quantity: 2,
    }
    mocks.menu.mockImplementation(async () => ({
      result: true,
      data: {
        ...customerMenu,
        items: [{ ...customerEntry, available_qty: 3 - server.total_quantity }],
      },
    }))
    const wrapper = setup()
    await settle()
    await wrapper.get('.plus').trigger('click')
    await settle()
    expect(wrapper.get('.plus').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('可用量已全部選完')
    expect(mocks.put).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
  it('總份數已滿時只能減少（M8）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: expiry }],
      active_cart_count: 1,
      total_quantity: 10,
    }
    const wrapper = setup()
    await settle()
    expect(wrapper.get('.plus').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.minus').attributes('disabled')).toBeUndefined()
    expect(wrapper.text()).toContain('已達所有購物車合計 10 份上限')
    wrapper.unmount()
  })
  it('409 期間停用控制，重新讀取並還原伺服器數量，只顯示全域提示一次（M7）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: expiry }],
      active_cart_count: 1,
      total_quantity: 2,
    }
    const wrapper = setup()
    await settle()
    let reject!: (error: unknown) => void
    mocks.put.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    await wrapper.get('.plus').trigger('click')
    expect(wrapper.get('.plus').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.minus').attributes('disabled')).toBeDefined()
    const serverCart = {
      ...cart,
      expires_at: expiry,
      items: [{ ...cart.items[0]!, quantity: 1 }],
      total_quantity: 1,
    }
    server = { ...emptyCarts, carts: [serverCart], active_cart_count: 1, total_quantity: 1 }
    mocks.error('可用量不足，目前最多可選 1 份')
    reject(
      new AppError({
        status: 409,
        code: 'RES_CONFLICT',
        message: '可用量不足，目前最多可選 1 份',
        handled: true,
      }),
    )
    await settle()
    expect(wrapper.text()).toContain('已選 1 份')
    expect(mocks.error).toHaveBeenCalledOnce()
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(mocks.menu).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
  it('餐次取消後顯示不存在畫面且不另加提示（M17）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: expiry }],
      active_cart_count: 1,
      total_quantity: 2,
    }
    const wrapper = setup()
    await settle()
    mocks.put.mockRejectedValueOnce(
      new AppError({
        status: 404,
        code: 'RES_NOT_FOUND',
        message: '訂購餐次不存在或未開放',
        handled: false,
      }),
    )
    mocks.menu.mockRejectedValueOnce(
      new AppError({
        status: 404,
        code: 'RES_NOT_FOUND',
        message: '訂購餐次不存在或未開放',
        handled: false,
      }),
    )
    await wrapper.get('.plus').trigger('click')
    await settle()
    expect(wrapper.text()).toContain('訂購餐次不存在或未開放')
    expect(wrapper.text()).not.toContain('查看購物車')
    expect(mocks.error).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('菜色被移除時顯示一則錯誤並更新菜單（M18）', async () => {
    server = {
      ...emptyCarts,
      carts: [{ ...cart, expires_at: expiry }],
      active_cart_count: 1,
      total_quantity: 2,
    }
    const wrapper = setup()
    await settle()
    mocks.put.mockRejectedValueOnce(
      new AppError({
        status: 404,
        code: 'RES_NOT_FOUND',
        message: '這道菜色不在此訂購餐次中',
        handled: false,
      }),
    )
    mocks.menu.mockResolvedValueOnce({ result: true, data: { ...customerMenu, items: [] } })
    await wrapper.get('.plus').trigger('click')
    await settle()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('這道菜色不在此訂購餐次中')
    expect(wrapper.text()).toContain('目前沒有菜色')
    wrapper.unmount()
  })
})
