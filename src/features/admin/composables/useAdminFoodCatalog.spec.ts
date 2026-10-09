import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAdminFoodCatalog } from './useAdminFoodCatalog'

const mocks = vi.hoisted(() => ({
  vendorList: vi.fn(),
  vendorCreate: vi.fn(),
  vendorUpdate: vi.fn(),
  vendorDelete: vi.fn(),
  categoryList: vi.fn(),
  getNutrition: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirmAndDelete: vi.fn(),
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
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  adminFoodOptionsAPI: { getNutrition: mocks.getNutrition },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('@/core/ui/confirmDelete', () => ({ confirmAndDelete: mocks.confirmAndDelete }))
vi.mock('element-plus', () => ({ ElMessage: { success: mocks.success, error: mocks.error } }))

const vendor = {
  id: 1,
  code: 'family_mart',
  name: '全家',
  channel: 'convenience_store',
  channel_label: '超商',
  sort_order: 1,
  is_active: true,
}

describe('useAdminFoodCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
})
