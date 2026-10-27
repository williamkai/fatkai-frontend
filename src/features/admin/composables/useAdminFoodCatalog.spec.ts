import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAdminFoodCatalog } from './useAdminFoodCatalog'
import type { AdminFoodCategory, AdminFoodVendor } from '../types'

const mocks = vi.hoisted(() => ({
  vendorList: vi.fn(),
  vendorCreate: vi.fn(),
  vendorUpdate: vi.fn(),
  vendorDelete: vi.fn(),
  categoryList: vi.fn(),
  categoryCreate: vi.fn(),
  categoryUpdate: vi.fn(),
  categoryDelete: vi.fn(),
  getNutrition: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  confirmAndDelete: vi.fn<typeof import('@/core/ui/confirmDelete').confirmAndDelete>(),
}))

vi.mock('../api', () => ({
  adminFoodVendorAPI: {
    list: mocks.vendorList,
    create: mocks.vendorCreate,
    update: mocks.vendorUpdate,
    delete: mocks.vendorDelete,
  },
  adminFoodCategoryAPI: {
    list: mocks.categoryList,
    create: mocks.categoryCreate,
    update: mocks.categoryUpdate,
    delete: mocks.categoryDelete,
  },
  adminFoodOptionsAPI: { getNutrition: mocks.getNutrition },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('@/core/ui/confirmDelete', () => ({ confirmAndDelete: mocks.confirmAndDelete }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

const vendor: AdminFoodVendor = {
  id: 1,
  code: 'family_mart',
  name: '全家',
  channel: 'convenience_store',
  channel_label: '超商',
  sort_order: 1,
  is_active: true,
}
const category: AdminFoodCategory = {
  id: 2,
  code: 'rice_roll',
  name: '飯糰',
  sort_order: 1,
  is_active: true,
}

describe('useAdminFoodCatalog', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    const actual =
      await vi.importActual<typeof import('@/core/ui/confirmDelete')>('@/core/ui/confirmDelete')
    mocks.confirmAndDelete.mockImplementation(actual.confirmAndDelete)
    mocks.confirm.mockResolvedValue('confirm')
    mocks.vendorDelete.mockResolvedValue({ result: true })
    mocks.categoryDelete.mockResolvedValue({ result: true })
    mocks.categoryCreate.mockResolvedValue({ result: true, data: category })
    mocks.categoryUpdate.mockResolvedValue({ result: true, data: category })
    mocks.vendorList.mockResolvedValue({ result: true, data: [vendor] })
    mocks.categoryList.mockResolvedValue({ result: true, data: [] })
    mocks.getNutrition.mockResolvedValue({
      result: true,
      data: {
        nutrition: {
          vendor_channels: [{ value: 'convenience_store', label: '超商' }],
          allergens: [],
        },
      },
    })
  })

  it('fetchAll 讀取廠商、分類與通路選項（含已停用項目由後端回傳）', async () => {
    const state = useAdminFoodCatalog()

    await state.fetchAll()

    expect(state.vendors.value).toEqual([vendor])
    expect(state.channelOptions.value).toEqual([{ value: 'convenience_store', label: '超商' }])
  })

  it('新增成功後提示並重讀清單', async () => {
    mocks.vendorCreate.mockResolvedValueOnce({ result: true, data: vendor })
    const state = useAdminFoodCatalog()

    const ok = await state.createVendor({
      code: 'seven',
      name: '7-11',
      channel: 'convenience_store',
    })

    expect(ok).toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('廠商已新增')
    expect(mocks.vendorList).toHaveBeenCalledTimes(1)
  })

  it('更新（含只切換啟用狀態）只送變動欄位，不送 code', async () => {
    mocks.vendorUpdate.mockResolvedValueOnce({ result: true, data: vendor })
    const state = useAdminFoodCatalog()

    await state.updateVendor(1, { is_active: false })

    expect(mocks.vendorUpdate).toHaveBeenCalledWith(1, { is_active: false })
  })

  it('寫入被後端拒絕（例如重複代碼）時回傳 false 並交給共用錯誤提示', async () => {
    const error = new Error('duplicate')
    mocks.vendorCreate.mockRejectedValueOnce(error)
    const state = useAdminFoodCatalog()

    const ok = await state.createVendor({
      code: 'seven',
      name: '7-11',
      channel: 'convenience_store',
    })

    expect(ok).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '新增廠商失敗')
    expect(mocks.vendorList).not.toHaveBeenCalled()
  })

  it('刪除走確認流程，提示仍有食物使用時請改為停用', async () => {
    mocks.confirmAndDelete.mockResolvedValueOnce(false)
    const state = useAdminFoodCatalog()

    await state.deleteVendor(vendor)

    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: expect.stringContaining('改為停用'),
        errorFallback: expect.stringContaining('改為停用'),
      }),
    )
  })

  it('載入中顯示 loading，分類與通路選項完整寫入狀態', async () => {
    let resolveList!: (response: { result: boolean; data: AdminFoodVendor[] }) => void
    mocks.vendorList.mockReturnValueOnce(
      new Promise<{ result: boolean; data: AdminFoodVendor[] }>((resolve) => {
        resolveList = resolve
      }),
    )
    mocks.categoryList.mockResolvedValueOnce({ result: true, data: [category] })
    const state = useAdminFoodCatalog()
    const pending = state.fetchAll()
    expect(state.isLoading.value).toBe(true)
    expect(state.vendors.value).toEqual([])
    resolveList({ result: true, data: [vendor] })
    await pending
    expect(state.isLoading.value).toBe(false)
    expect(state.vendors.value).toEqual([vendor])
    expect(state.categories.value).toEqual([category])
  })

  it.each([undefined, '權限不足'])(
    '清單語意失敗保留原資料並顯示後端訊息或 fallback：%s',
    async (message: string | undefined) => {
      const state = useAdminFoodCatalog()
      await state.fetchAll()
      mocks.vendorList.mockResolvedValueOnce({ result: false, message })
      mocks.categoryList.mockResolvedValueOnce({ result: false, message })
      mocks.getNutrition.mockResolvedValueOnce({ result: false })
      await state.fetchAll()
      expect(mocks.error.mock.calls).toEqual([
        [message ?? '廠商清單載入失敗'],
        [message ?? '分類清單載入失敗'],
      ])
      expect(state.vendors.value).toEqual([vendor])
      expect(state.channelOptions.value).toEqual([{ value: 'convenience_store', label: '超商' }])
      expect(state.isLoading.value).toBe(false)
    },
  )

  it('載入例外交由共用回饋處理，loading 解除且不另跳 toast', async () => {
    const error = new Error('forbidden')
    mocks.categoryList.mockRejectedValueOnce(error)
    const state = useAdminFoodCatalog()
    await state.fetchAll()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '廠商與分類載入失敗')
    expect(mocks.error).not.toHaveBeenCalled()
    expect(state.isLoading.value).toBe(false)
  })

  it('寫入中阻止同種與跨種類重複送出，成功且重載完成才解除鎖定', async () => {
    let resolveCreate!: (response: { result: boolean }) => void
    mocks.vendorCreate.mockReturnValueOnce(
      new Promise<{ result: boolean }>((resolve) => {
        resolveCreate = resolve
      }),
    )
    const state = useAdminFoodCatalog()
    const data = { code: 'seven', name: '7-11', channel: 'convenience_store' }
    const pending = state.createVendor(data)
    expect(state.isSubmitting.value).toBe(true)
    expect(await state.createVendor(data)).toBe(false)
    expect(await state.createCategory({ code: 'rice_roll', name: '飯糰' })).toBe(false)
    expect(mocks.vendorCreate).toHaveBeenCalledOnce()
    expect(mocks.categoryCreate).not.toHaveBeenCalled()
    resolveCreate({ result: true })
    expect(await pending).toBe(true)
    expect(state.isSubmitting.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(await state.createCategory({ code: 'rice_roll', name: '飯糰' })).toBe(true)
  })

  it('分類新增與更新傳送正確 payload、成功提示並重載', async () => {
    const state = useAdminFoodCatalog()
    const create = { code: 'rice_roll', name: '飯糰', sort_order: 2, is_active: true }
    expect(await state.createCategory(create)).toBe(true)
    expect(mocks.categoryCreate).toHaveBeenCalledWith(create)
    expect(await state.updateCategory(2, { name: '飯糰壽司', is_active: false })).toBe(true)
    expect(mocks.categoryUpdate).toHaveBeenCalledWith(2, { name: '飯糰壽司', is_active: false })
    expect(mocks.success.mock.calls).toEqual([['分類已新增'], ['分類已更新']])
    expect(mocks.categoryList).toHaveBeenCalledTimes(2)
  })

  it.each([undefined, '分類代碼已存在'])(
    '寫入語意失敗回傳 false，解鎖且不重載：%s',
    async (message: string | undefined) => {
      mocks.categoryCreate.mockResolvedValueOnce({ result: false, message })
      const state = useAdminFoodCatalog()
      expect(await state.createCategory({ code: 'rice_roll', name: '飯糰' })).toBe(false)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message ?? '新增分類失敗')
      expect(mocks.success).not.toHaveBeenCalled()
      expect(mocks.categoryList).not.toHaveBeenCalled()
      expect(state.isSubmitting.value).toBe(false)
    },
  )

  it.each(['vendor', 'category'] as const)(
    '刪除 %s 必須等使用者確認，成功才重載清單',
    async (kind) => {
      let resolveConfirm!: (value: string) => void
      mocks.confirm.mockReturnValueOnce(
        new Promise<string>((resolve) => {
          resolveConfirm = resolve
        }),
      )
      const state = useAdminFoodCatalog()
      const pending =
        kind === 'vendor' ? state.deleteVendor(vendor) : state.deleteCategory(category)
      const deleteMock = kind === 'vendor' ? mocks.vendorDelete : mocks.categoryDelete
      expect(deleteMock).not.toHaveBeenCalled()
      expect(mocks.confirm).toHaveBeenCalledWith(
        expect.stringContaining(kind === 'vendor' ? '全家' : '飯糰'),
        '刪除確認',
        expect.any(Object),
      )
      resolveConfirm('confirm')
      expect(await pending).toBe(true)
      expect(deleteMock).toHaveBeenCalledExactlyOnceWith(kind === 'vendor' ? 1 : 2)
      expect(mocks.success).toHaveBeenCalledExactlyOnceWith('刪除成功')
      expect(mocks.vendorList).toHaveBeenCalledOnce()
    },
  )

  it('取消刪除不呼叫 API、不提示成功也不重載', async () => {
    mocks.confirm.mockRejectedValueOnce('cancel')
    const state = useAdminFoodCatalog()
    expect(await state.deleteCategory(category)).toBe(false)
    expect(mocks.categoryDelete).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.categoryList).not.toHaveBeenCalled()
  })

  it.each([undefined, '仍有食物使用'])(
    '刪除被拒絕只顯示一次錯誤，不重載：%s',
    async (message: string | undefined) => {
      mocks.vendorDelete.mockResolvedValueOnce({ result: false, message })
      const state = useAdminFoodCatalog()
      expect(await state.deleteVendor(vendor)).toBe(false)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message ?? '刪除失敗')
      expect(mocks.success).not.toHaveBeenCalled()
      expect(mocks.vendorList).not.toHaveBeenCalled()
    },
  )

  it('刪除 API 例外交由共用回饋，保留原清單', async () => {
    const error = new Error('still referenced')
    mocks.categoryDelete.mockRejectedValueOnce(error)
    const state = useAdminFoodCatalog()
    state.categories.value = [category]
    expect(await state.deleteCategory(category)).toBe(false)
    expect(state.categories.value).toEqual([category])
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
      error,
      '刪除失敗，仍有食物使用時請改為停用',
    )
    expect(mocks.success).not.toHaveBeenCalled()
  })
})
