import { beforeEach, describe, expect, it, vi } from 'vitest'

import { adminFoodCategoryAPI, adminFoodImportAPI, adminFoodVendorAPI } from './foodCatalog'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({ default: mocks }))

describe('admin food catalog APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('廠商 CRUD 對應 /v1/admin/food-vendors/', () => {
    adminFoodVendorAPI.list()
    adminFoodVendorAPI.create({ code: 'seven', name: '7-11', channel: 'convenience_store' })
    adminFoodVendorAPI.update(3, { is_active: false })
    adminFoodVendorAPI.delete(3)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/food-vendors/')
    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/food-vendors/', expect.any(Object))
    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/food-vendors/3', { is_active: false })
    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/food-vendors/3')
  })

  it('分類 CRUD 對應 /v1/admin/food-categories/', () => {
    adminFoodCategoryAPI.list()
    adminFoodCategoryAPI.update(2, { name: '飲料' })
    adminFoodCategoryAPI.delete(2)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/food-categories/')
    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/food-categories/2', { name: '飲料' })
    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/food-categories/2')
  })

  it('匯入 POST 到 /v1/admin/food-items/import，並放寬逾時', () => {
    const body = {
      vendor_code: 'family_mart',
      items: [],
      dry_run: true,
      on_existing: 'update' as const,
      include_edited: true,
      update_forks: true,
      update_brand: true,
    }

    adminFoodImportAPI.import(body)

    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/food-items/import', body, {
      timeout: 120000,
    })
  })
})
