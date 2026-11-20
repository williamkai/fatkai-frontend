import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import type { ProductCategoryRead } from '../types'
import { AppError } from '@/core/http/errors'
import {
  createCategory,
  createDeferred,
  createProductListItem,
  createProductPage,
  createResponse,
} from '../test/fixtures'
import {
  SHOP_VIEW_STORAGE_KEY,
  useShopProductList,
  type UseShopProductListReturn,
} from './useShopProductList'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  categories: vi.fn(),
  feedback: vi.fn(),
  error: vi.fn(),
}))
vi.mock('../api', () => ({
  shopProductAPI: { list: mocks.list },
  shopCategoryAPI: { list: mocks.categories },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: mocks.feedback }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

async function mountList(
  url = '/shop',
): Promise<{ state: UseShopProductListReturn; router: Router; unmount: () => void }> {
  let state!: UseShopProductListReturn
  const host = defineComponent({
    setup() {
      state = useShopProductList()
      return () => h('div')
    },
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/shop', component: host }],
  })
  await router.push(url)
  const wrapper = mount(host, { global: { plugins: [router] } })
  await flushPromises()
  return { state, router, unmount: (): void => wrapper.unmount() }
}

describe('useShopProductList', (): void => {
  beforeEach((): void => {
    localStorage.clear()
    vi.clearAllMocks()
    mocks.list.mockResolvedValue(createProductPage([createProductListItem()]))
    mocks.categories.mockResolvedValue(createResponse([createCategory()]))
  })
  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it('預設卡片、切換後儲存並於下一次載入還原列表檢視', async (): Promise<void> => {
    const first = await mountList()
    expect(first.state.viewMode.value).toBe('card')
    first.state.setViewMode('list')
    expect(localStorage.getItem(SHOP_VIEW_STORAGE_KEY)).toBe('list')
    first.unmount()
    const second = await mountList()
    expect(second.state.viewMode.value).toBe('list')
    second.unmount()
  })

  it('儲存被封鎖或偏好無效仍能顯示商品並切換', async (): Promise<void> => {
    const warn = vi.spyOn(console, 'warn').mockImplementation((): void => undefined)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((): never => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation((): never => {
      throw new Error('blocked')
    })
    const { state, unmount } = await mountList()
    expect(state.viewMode.value).toBe('card')
    state.setViewMode('list')
    expect(state.viewMode.value).toBe('list')
    expect(state.products.value).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('由分享網址初始化分類並載入公開商品與分類', async (): Promise<void> => {
    const { state, unmount } = await mountList('/shop?category_id=3')
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith({ page: 1, per_page: 12, category_id: 3 })
    expect(state.products.value[0]?.name).toBe('棒球帽')
    expect(state.categories.value[0]?.name).toBe('配件')
    expect(state.total.value).toBe(1)
    expect(state.isLoading.value).toBe(false)
    expect(state.isCategoryLoading.value).toBe(false)
    expect('handleDelete' in state).toBe(false)
    unmount()
  })

  it.each(['0', '-1', 'abc', '1.5', '9007199254740992', '3&category_id=4'])(
    '無效 category_id=%s 不傳入 API',
    async (value: string): Promise<void> => {
      const { state, unmount } = await mountList(`/shop?category_id=${value}`)
      expect(state.queryParams.category_id).toBeUndefined()
      expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 12, category_id: undefined })
      unmount()
    },
  )

  it('切換分類更新網址、保留其他查詢並重設分頁；同分類不重送', async (): Promise<void> => {
    const { state, router, unmount } = await mountList('/shop?source=share')
    state.changePage(2)
    await flushPromises()
    expect(state.queryParams.page).toBe(2)
    await state.handleCategoryFilter('3')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ source: 'share', category_id: '3' })
    expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, per_page: 12, category_id: 3 })
    mocks.list.mockClear()
    await state.handleCategoryFilter('3')
    expect(mocks.list).not.toHaveBeenCalled()
    await state.handleCategoryFilter('')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ source: 'share' })
    expect(state.queryParams.category_id).toBeUndefined()
    unmount()
  })

  it('同頁網址變更及瀏覽器返回會同步分類與商品', async (): Promise<void> => {
    const { state, router, unmount } = await mountList('/shop?category_id=3')
    await router.push('/shop?category_id=4')
    await flushPromises()
    expect(state.queryParams.category_id).toBe(4)
    router.back()
    await vi.waitFor((): void => {
      expect(state.queryParams.category_id).toBe(3)
    })
    expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, per_page: 12, category_id: 3 })
    unmount()
  })

  it('商品載入失敗與空清單分開，重試成功後清除錯誤', async (): Promise<void> => {
    mocks.list.mockRejectedValueOnce(
      new AppError({ message: 'failed', code: 'UNKNOWN', status: 500, handled: true }),
    )
    const { state, unmount } = await mountList()
    expect(state.loadError.value).toBe(true)
    expect(state.products.value).toEqual([])
    await state.fetchProducts()
    expect(state.loadError.value).toBe(false)
    expect(state.products.value).toHaveLength(1)
    unmount()
  })

  it('分類失敗可獨立重試，不阻擋商品顯示且不重複顯示 API 錯誤', async (): Promise<void> => {
    const error = new AppError({
      message: 'disabled',
      code: 'RES_NOT_FOUND',
      status: 404,
      handled: false,
    })
    mocks.categories.mockRejectedValueOnce(error)
    const { state, unmount } = await mountList()
    expect(state.categoryLoadError.value).toBe(true)
    expect(state.products.value).toHaveLength(1)
    expect(mocks.feedback).toHaveBeenCalledWith(error, '商品分類載入失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
    expect(mocks.error).not.toHaveBeenCalled()
    await state.fetchCategories()
    expect(state.categoryLoadError.value).toBe(false)
    expect(state.categories.value).toHaveLength(1)
    unmount()
  })

  it('分類業務失敗保留錯誤狀態並顯示後端訊息', async (): Promise<void> => {
    mocks.categories.mockResolvedValueOnce({ result: false, data: [], message: '分類讀取失敗' })
    const { state, unmount } = await mountList()
    expect(state.categoryLoadError.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledWith('分類讀取失敗')
    unmount()
  })

  it('較舊分類回應不覆蓋重試結果，離頁後也不更新', async (): Promise<void> => {
    const old = createDeferred<ApiResponse<ProductCategoryRead[]>>()
    mocks.categories.mockReturnValueOnce(old.promise)
    const { state, unmount } = await mountList()
    expect(state.isCategoryLoading.value).toBe(true)
    await state.fetchCategories()
    old.resolve(createResponse([createCategory({ name: '舊分類' })]))
    await flushPromises()
    expect(state.categories.value[0]?.name).toBe('配件')
    const afterLeave = createDeferred<ApiResponse<ProductCategoryRead[]>>()
    mocks.categories.mockReturnValueOnce(afterLeave.promise)
    const pending = state.fetchCategories()
    unmount()
    afterLeave.resolve(createResponse([]))
    await pending
    expect(state.categories.value).toHaveLength(1)
  })
})
