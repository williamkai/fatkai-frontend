import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AdminProduct, AdminProductCreate } from '../types'
import { useAdminShopProduct, type UseAdminShopProductReturn } from './useAdminShopProduct'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  fetchData: vi.fn(),
  handleDelete: vi.fn(),
  useBaseList: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({ useBaseList: mocks.useBaseList }))
vi.mock('../api', () => ({
  adminShopProductAPI: { list: vi.fn(), create: mocks.create, update: mocks.update },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

const product: AdminProduct = {
  id: 5,
  category_id: 3,
  category_name: '配件',
  name: '棒球帽',
  description: '',
  is_listed: true,
  variants: [{ id: 10, name: '藍色', price: 390, is_listed: true, sort_order: 0 }],
  images: [],
  created_at: '2026-11-11T00:00:00Z',
  updated_at: '2026-11-11T00:00:00Z',
}
const payload: AdminProductCreate = {
  category_id: 3,
  name: '棒球帽',
  description: '',
  is_listed: false,
  variants: [{ name: '藍色', price: 390, is_listed: true }],
  image_file_ids: [],
}

function mountComposable(): UseAdminShopProductReturn {
  mocks.useBaseList.mockReturnValue({
    list: ref([product]),
    total: ref(1),
    queryParams: reactive({ page: 1, per_page: 10, category_id: null, is_listed: null }),
    fetchData: mocks.fetchData,
    handleSearch: vi.fn(),
    changePage: vi.fn(),
    handleDelete: mocks.handleDelete,
    isLoading: ref(false),
    loadError: ref(false),
  })
  let state!: UseAdminShopProductReturn
  mount(
    defineComponent({
      setup() {
        state = useAdminShopProduct()
        return () => h('div')
      },
    }),
  )
  return state
}

describe('useAdminShopProduct', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.create.mockResolvedValue({ result: true, data: product })
    mocks.update.mockResolvedValue({ result: true, data: product })
  })

  it('掛載時以預設查詢條件載入清單', () => {
    const state = mountComposable()

    expect(mocks.useBaseList).toHaveBeenCalledWith(expect.any(Object), {
      page: 1,
      per_page: 10,
      category_id: null,
      is_listed: null,
    })
    expect(mocks.fetchData).toHaveBeenCalledOnce()
    expect(state.products.value).toEqual([product])
    expect(state.total.value).toBe(1)
  })

  it('新增與更新成功後提示並重讀清單', async () => {
    const state = mountComposable()
    mocks.fetchData.mockClear()

    expect(await state.createProduct(payload)).toBe(true)
    expect(await state.updateProduct(5, { is_listed: false })).toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(payload)
    expect(mocks.update).toHaveBeenCalledWith(5, { is_listed: false })
    expect(mocks.success.mock.calls).toEqual([['商品已新增'], ['商品已更新']])
    expect(mocks.fetchData).toHaveBeenCalledTimes(2)
  })

  it.each([undefined, '規格名稱重複'])(
    '寫入語意失敗顯示後端訊息或 fallback，不重讀清單：%s',
    async (message: string | undefined) => {
      mocks.create.mockResolvedValueOnce({ result: false, message })
      const state = mountComposable()
      mocks.fetchData.mockClear()

      expect(await state.createProduct(payload)).toBe(false)

      expect(mocks.error).toHaveBeenCalledWith(message ?? '新增商品失敗')
      expect(mocks.fetchData).not.toHaveBeenCalled()
      expect(state.isSubmitting.value).toBe(false)
    },
  )

  it('寫入例外交給共用錯誤提示並回傳 false', async () => {
    const error = new Error('boom')
    mocks.update.mockRejectedValueOnce(error)
    const state = mountComposable()

    expect(await state.updateProduct(5, { name: '新名稱' })).toBe(false)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新商品失敗')
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('寫入中阻止重複送出，完成後才解除鎖定', async () => {
    let resolveCreate!: (response: { result: boolean }) => void
    mocks.create.mockReturnValueOnce(
      new Promise<{ result: boolean }>((resolve) => {
        resolveCreate = resolve
      }),
    )
    const state = mountComposable()
    const pending = state.createProduct(payload)
    expect(state.isSubmitting.value).toBe(true)
    expect(await state.updateProduct(5, { is_listed: false })).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    resolveCreate({ result: true })
    expect(await pending).toBe(true)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('刪除交給 useBaseList，確認訊息提醒無法復原並建議改用下架', async () => {
    mocks.handleDelete.mockResolvedValueOnce(true)
    const state = mountComposable()

    expect(await state.deleteProduct(product)).toBe(true)

    expect(mocks.handleDelete).toHaveBeenCalledWith(5, expect.stringContaining('無法復原'))
    expect(mocks.handleDelete.mock.calls[0]?.[1]).toContain('下架')
  })

  it('放棄變更的確認：確定回傳 true，取消回傳 false', async () => {
    const state = mountComposable()
    mocks.confirm.mockResolvedValueOnce('confirm')
    expect(await state.confirmDiscardChanges()).toBe(true)
    mocks.confirm.mockRejectedValueOnce('cancel')
    expect(await state.confirmDiscardChanges()).toBe(false)
  })
})
