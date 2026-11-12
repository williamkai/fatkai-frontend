import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import { AppError } from '@/core/http/errors'
import type { ProductPublicRead } from '../types'
import { createDeferred, createProduct, createResponse } from '../test/fixtures'
import { useShopProductDetail, type UseShopProductDetailReturn } from './useShopProductDetail'

const mocks = vi.hoisted(() => ({ getById: vi.fn(), feedback: vi.fn(), error: vi.fn() }))
vi.mock('../api', () => ({ shopProductAPI: { getById: mocks.getById } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

async function mountDetail(
  id = '5',
): Promise<{ state: UseShopProductDetailReturn; router: Router; unmount: () => void }> {
  let state!: UseShopProductDetailReturn
  const host = defineComponent({
    setup() {
      state = useShopProductDetail()
      return () => h('div')
    },
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/shop/products/:id', component: host }],
  })
  await router.push(`/shop/products/${id}`)
  const wrapper = mount(host, { global: { plugins: [router] } })
  await flushPromises()
  return { state, router, unmount: (): void => wrapper.unmount() }
}

describe('useShopProductDetail', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
    mocks.getById.mockResolvedValue(createResponse(createProduct()))
  })

  it('掛載時讀取商品，預選第一筆規格，切換規格只變更價格', async (): Promise<void> => {
    const { state, unmount } = await mountDetail()
    expect(mocks.getById).toHaveBeenCalledExactlyOnceWith(5)
    expect(state.product.value?.name).toBe('棒球帽')
    expect(state.selectedVariant.value?.price).toBe(1390)
    expect(state.quantity.value).toBe(1)
    state.selectedVariantId.value = 11
    expect(state.selectedVariant.value?.name).toBe('紅色')
    expect(state.selectedVariant.value?.price).toBe(1490)
    expect(mocks.getById).toHaveBeenCalledOnce()
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it.each(['abc', '0', '-1', '1.5', '9007199254740992'])(
    '無效商品 ID %s 直接顯示找不到商品，不呼叫 API',
    async (id: string): Promise<void> => {
      const { state, unmount } = await mountDetail(id)
      expect(mocks.getById).not.toHaveBeenCalled()
      expect(state.isNotFound.value).toBe(true)
      expect(state.isLoading.value).toBe(false)
      unmount()
    },
  )

  it('404／不可見商品顯示 not-found，不重複顯示錯誤 toast', async (): Promise<void> => {
    mocks.getById.mockRejectedValueOnce(
      new AppError({ message: '找不到該商品', code: 'RES_NOT_FOUND', status: 404, handled: false }),
    )
    const { state, unmount } = await mountDetail()
    expect(state.isNotFound.value).toBe(true)
    expect(state.loadError.value).toBe(false)
    expect(state.product.value).toBeNull()
    expect(mocks.feedback).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    unmount()
  })

  it('一般 API 錯誤提供重試，成功後恢復商品與規格', async (): Promise<void> => {
    const error = new AppError({ message: 'failed', code: 'UNKNOWN', status: 500, handled: true })
    mocks.getById.mockRejectedValueOnce(error)
    const { state, unmount } = await mountDetail()
    expect(state.loadError.value).toBe(true)
    expect(state.isNotFound.value).toBe(false)
    expect(mocks.feedback).toHaveBeenCalledWith(error, '商品載入失敗')
    expect(mocks.error).not.toHaveBeenCalled()
    await state.fetchProduct()
    expect(state.loadError.value).toBe(false)
    expect(state.selectedVariantId.value).toBe(10)
    expect(state.quantity.value).toBe(1)
    unmount()
  })

  it.each(['RES_NOT_FOUND', 'UNKNOWN'])(
    '業務失敗 %s 區分找不到商品與一般錯誤',
    async (code: string): Promise<void> => {
      mocks.getById.mockResolvedValueOnce({ result: false, code, message: '無法讀取', data: null })
      const { state, unmount } = await mountDetail()
      expect(state.isNotFound.value).toBe(code === 'RES_NOT_FOUND')
      expect(state.loadError.value).toBe(code !== 'RES_NOT_FOUND')
      expect(mocks.error).toHaveBeenCalledTimes(code === 'RES_NOT_FOUND' ? 0 : 1)
      unmount()
    },
  )

  it('同路由換商品會清除前一商品與選擇，較舊成功回應不覆蓋新商品', async (): Promise<void> => {
    const old = createDeferred<ApiResponse<ProductPublicRead>>()
    mocks.getById.mockReturnValueOnce(old.promise)
    const { state, router, unmount } = await mountDetail()
    expect(state.isLoading.value).toBe(true)
    mocks.getById.mockResolvedValueOnce(createResponse(createProduct({ id: 6, name: '新商品' })))
    await router.push('/shop/products/6')
    await flushPromises()
    state.selectedVariantId.value = 11
    old.resolve(createResponse(createProduct()))
    await flushPromises()
    expect(state.product.value?.id).toBe(6)
    expect(state.selectedVariantId.value).toBe(11)
    state.quantity.value = 4
    expect(state.isLoading.value).toBe(false)
    mocks.getById.mockResolvedValueOnce(createResponse(createProduct({ id: 7 })))
    await router.push('/shop/products/7')
    await flushPromises()
    expect(state.selectedVariantId.value).toBe(10)
    expect(state.quantity.value).toBe(1)
    unmount()
  })

  it('較舊失敗及離頁後完成的請求不污染目前狀態或顯示回饋', async (): Promise<void> => {
    const old = createDeferred<ApiResponse<ProductPublicRead>>()
    mocks.getById.mockReturnValueOnce(old.promise)
    const { state, router, unmount } = await mountDetail()
    await router.push('/shop/products/6')
    await flushPromises()
    old.reject(new Error('舊請求失敗'))
    await flushPromises()
    expect(state.loadError.value).toBe(false)
    expect(mocks.feedback).not.toHaveBeenCalled()
    const afterLeave = createDeferred<ApiResponse<ProductPublicRead>>()
    mocks.getById.mockReturnValueOnce(afterLeave.promise)
    const pending = state.fetchProduct()
    expect(state.product.value).toBeNull()
    unmount()
    afterLeave.resolve(createResponse(createProduct()))
    await pending
    expect(state.product.value).toBeNull()
  })
})
