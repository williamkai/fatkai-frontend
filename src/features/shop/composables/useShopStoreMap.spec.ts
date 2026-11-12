import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import {
  createResponse,
  createSelectedStore,
  createStoreMapSession,
  createDeferred,
} from '../test/fixtures'
import type { ApiResponse } from '@/core/types'
import type { StoreMapSessionRead } from '../types'
import { useShopStoreMap, type UseShopStoreMapReturn } from './useShopStoreMap'
import { SHOP_CHECKOUT_DRAFT_KEY } from './useShopCheckoutDraft'

const mocks = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn(), feedback: vi.fn() }))
vi.mock('../api', () => ({ shopStoreMapAPI: { create: mocks.create, get: mocks.get } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))
enableAutoUnmount(afterEach)
beforeEach((): void => {
  vi.clearAllMocks()
  sessionStorage.clear()
  mocks.create.mockResolvedValue(createResponse(createStoreMapSession()))
  mocks.get.mockResolvedValue(createResponse(createSelectedStore()))
})
afterEach((): void => {
  vi.restoreAllMocks()
})
async function setup(
  path = '/shop/checkout',
): Promise<{ state: UseShopStoreMapReturn; router: Router; unmount: () => void }> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/shop/checkout', component: { render: (): null => null } }],
  })
  await router.push(path)
  let state!: UseShopStoreMapReturn
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useShopStoreMap()
        return () => h('div')
      },
    }),
    { global: { plugins: [router] } },
  )
  return { state, router, unmount: (): void => wrapper.unmount() }
}
describe('useShopStoreMap', (): void => {
  it('先儲存最小草稿再提供原始 form，OK 不呼叫地圖', async (): Promise<void> => {
    const { state } = await setup()
    await state.openMap('ok_mart', { shippingMethodId: 1, buyerNote: '' })
    expect(mocks.create).not.toHaveBeenCalled()
    await state.openMap('seven_eleven', { shippingMethodId: 3, buyerNote: '小心包裝' })
    expect(state.session.value).toEqual(createStoreMapSession())
    expect(JSON.parse(sessionStorage.getItem(SHOP_CHECKOUT_DRAFT_KEY)!)).toEqual({
      shippingMethodId: 3,
      buyerNote: '小心包裝',
    })
  })
  it('返回只領取一次，移除 token 並保留其他 query 與 hash', async (): Promise<void> => {
    const { state, router } = await setup('/shop/checkout?store_map_token=abc&keep=1#note')
    expect(await state.consumeReturn()).toEqual(createSelectedStore())
    expect(await state.consumeReturn()).toBeNull()
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith('abc')
    expect(router.currentRoute.value.fullPath).toBe('/shop/checkout?keep=1#note')
  })
  it.each(['?store_map_error=invalid_session', '?store_map_token=expired'])(
    '失效返回顯示重選提示並清理 URL %s',
    async (query: string): Promise<void> => {
      mocks.get.mockRejectedValueOnce(
        new AppError({
          code: 'SHOP_STORE_MAP_NOT_FOUND',
          message: 'expired',
          status: 404,
          handled: false,
        }),
      )
      const { state, router } = await setup(`/shop/checkout${query}`)
      expect(await state.consumeReturn()).toBeNull()
      expect(state.notice.value).toContain('已失效')
      expect(router.currentRoute.value.query).toEqual({})
      expect(mocks.get).toHaveBeenCalledTimes(query.includes('token') ? 1 : 0)
    },
  )
  it('儲存被封鎖時不離站，並提供可操作訊息', async (): Promise<void> => {
    const { state } = await setup()
    vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((): never => {
      throw new Error('blocked')
    })
    await state.openMap('family_mart', { shippingMethodId: 2, buyerNote: '' })
    expect(state.session.value).toBeNull()
    expect(state.notice.value).toContain('無法儲存')
  })
  it('限流顯示等待提示；離頁後不再交付地圖 form', async (): Promise<void> => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ code: 'RATE_LIMIT_EXCEEDED', message: 'rate', status: 429, handled: true }),
    )
    const { state, unmount } = await setup()
    await state.openMap('seven_eleven', { shippingMethodId: 1, buyerNote: '' })
    expect(state.notice.value).toContain('請稍候')
    const pending = createDeferred<ApiResponse<StoreMapSessionRead>>()
    mocks.create.mockReturnValueOnce(pending.promise)
    const waiting = state.openMap('seven_eleven', { shippingMethodId: 1, buyerNote: '' })
    unmount()
    pending.resolve(createResponse(createStoreMapSession()))
    await waiting
    await flushPromises()
    expect(state.session.value).toBeNull()
  })
})
