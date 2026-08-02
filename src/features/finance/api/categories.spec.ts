import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateCategoryData, UpdateCategoryData } from '../types'
import { financeCategoryAPI } from './categories'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    delete: mocks.delete,
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('financeCategoryAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 預設取 100 筆並保留類型篩選', () => {
    financeCategoryAPI.list({ category_type: 'expense', page: 2 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/categories/', {
      params: { per_page: 100, category_type: 'expense', page: 2 },
    })
  })

  it('getById、create、update 與 delete 使用正確 endpoint', () => {
    const createPayload: CreateCategoryData = {
      name: '交通',
      category_type: 'expense',
      icon: '🚇',
    }
    const updatePayload: UpdateCategoryData = { name: '大眾運輸', sort_order: 2 }

    financeCategoryAPI.getById(3)
    financeCategoryAPI.create(createPayload)
    financeCategoryAPI.update(3, updatePayload)
    financeCategoryAPI.delete(3)

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/categories/3')
    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/categories/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/finance/categories/3', updatePayload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/finance/categories/3')
  })

  it('listDefaults 打系統預設分類 endpoint', () => {
    financeCategoryAPI.listDefaults()

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/category-defaults/')
  })
})
