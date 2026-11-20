import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

import { useAdminShopCategory } from './useAdminShopCategory'
import type { AdminProductCategory } from '../types'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  confirmAndDelete: vi.fn<typeof import('@/core/ui/confirmDelete').confirmAndDelete>(),
}))

vi.mock('../api', () => ({
  adminShopCategoryAPI: {
    list: mocks.list,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('@/core/ui/confirmDelete', () => ({ confirmAndDelete: mocks.confirmAndDelete }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

const category: AdminProductCategory = { id: 2, name: '冷凍食品', sort_order: 1, is_active: true }

describe('useAdminShopCategory', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    const actual =
      await vi.importActual<typeof import('@/core/ui/confirmDelete')>('@/core/ui/confirmDelete')
    mocks.confirmAndDelete.mockImplementation(actual.confirmAndDelete)
    mocks.confirm.mockResolvedValue('confirm')
    mocks.list.mockResolvedValue({ result: true, data: [category] })
    mocks.create.mockResolvedValue({ result: true, data: category })
    mocks.update.mockResolvedValue({ result: true, data: category })
    mocks.delete.mockResolvedValue({ result: true })
  })

  it('掛載時自動讀取分類', async () => {
    let state!: ReturnType<typeof useAdminShopCategory>
    const wrapper = mount(
      defineComponent({
        setup() {
          state = useAdminShopCategory()
          return () => null
        },
      }),
    )
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledOnce()
    expect(state.categories.value).toEqual([category])
    wrapper.unmount()
  })

  it('載入中顯示 loading，完成後寫入分類清單', async () => {
    let resolveList!: (response: { result: boolean; data: AdminProductCategory[] }) => void
    mocks.list.mockReturnValueOnce(
      new Promise<{ result: boolean; data: AdminProductCategory[] }>((resolve) => {
        resolveList = resolve
      }),
    )
    const state = useAdminShopCategory()
    const pending = state.fetchCategories()
    expect(state.isLoading.value).toBe(true)
    resolveList({ result: true, data: [category] })
    await pending
    expect(state.isLoading.value).toBe(false)
    expect(state.categories.value).toEqual([category])
  })

  it.each([undefined, '權限不足'])(
    '清單語意失敗保留原資料並顯示後端訊息或 fallback：%s',
    async (message: string | undefined) => {
      const state = useAdminShopCategory()
      await state.fetchCategories()
      mocks.list.mockResolvedValueOnce({ result: false, message })
      await state.fetchCategories()
      expect(mocks.error).toHaveBeenCalledWith(message ?? '商品分類載入失敗')
      expect(state.categories.value).toEqual([category])
    },
  )

  it('載入例外交由共用回饋處理，loading 解除且不另跳 toast', async () => {
    const error = new Error('forbidden')
    mocks.list.mockRejectedValueOnce(error)
    const state = useAdminShopCategory()
    await state.fetchCategories()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '商品分類載入失敗')
    expect(mocks.error).not.toHaveBeenCalled()
    expect(state.isLoading.value).toBe(false)
  })

  it('新增與更新成功後提示並重讀清單', async () => {
    const state = useAdminShopCategory()

    expect(await state.createCategory({ name: '五金' })).toBe(true)
    expect(await state.updateCategory(2, { is_active: false })).toBe(true)

    expect(mocks.create).toHaveBeenCalledWith({ name: '五金' })
    expect(mocks.update).toHaveBeenCalledWith(2, { is_active: false })
    expect(mocks.success.mock.calls).toEqual([['分類已新增'], ['分類已更新']])
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it.each([undefined, '分類名稱已存在'])(
    '寫入語意失敗顯示後端訊息或 fallback，不重讀清單：%s',
    async (message: string | undefined) => {
      mocks.create.mockResolvedValueOnce({ result: false, message })
      const state = useAdminShopCategory()

      expect(await state.createCategory({ name: '重複' })).toBe(false)

      expect(mocks.error).toHaveBeenCalledWith(message ?? '新增分類失敗')
      expect(mocks.list).not.toHaveBeenCalled()
      expect(state.isSubmitting.value).toBe(false)
    },
  )

  it('寫入例外交給共用錯誤提示並回傳 false', async () => {
    const error = new Error('duplicate')
    mocks.update.mockRejectedValueOnce(error)
    const state = useAdminShopCategory()

    expect(await state.updateCategory(2, { name: '重複' })).toBe(false)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新分類失敗')
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('寫入中阻止重複送出，成功且重載完成才解除鎖定', async () => {
    let resolveCreate!: (response: { result: boolean }) => void
    mocks.create.mockReturnValueOnce(
      new Promise<{ result: boolean }>((resolve) => {
        resolveCreate = resolve
      }),
    )
    const state = useAdminShopCategory()
    const pending = state.createCategory({ name: '五金' })
    expect(state.isSubmitting.value).toBe(true)
    expect(await state.updateCategory(2, { name: '被擋下' })).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    resolveCreate({ result: true })
    expect(await pending).toBe(true)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('刪除走確認流程，成功後重讀清單', async () => {
    const state = useAdminShopCategory()

    expect(await state.deleteCategory(category)).toBe(true)

    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: expect.stringContaining('改為停用'),
        errorFallback: expect.stringContaining('改為停用'),
      }),
    )
    expect(mocks.delete).toHaveBeenCalledWith(2)
    expect(mocks.list).toHaveBeenCalledOnce()
  })

  it.each([undefined, '仍有商品使用此分類'])(
    '刪除被後端拒絕時顯示訊息且不重讀清單：%s',
    async (message: string | undefined) => {
      mocks.delete.mockResolvedValueOnce({ result: false, message })
      const state = useAdminShopCategory()

      expect(await state.deleteCategory(category)).toBe(false)

      expect(mocks.error).toHaveBeenCalledWith(message ?? '刪除失敗')
      expect(mocks.list).not.toHaveBeenCalled()
    },
  )
})
