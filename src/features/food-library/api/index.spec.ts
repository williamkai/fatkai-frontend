import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { CreateFoodData, FoodQueryParams, UpdateFoodData } from '../types'
import { foodItemAPI } from './index'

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

describe('foodItemAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('create 傳送完整食物 payload', () => {
    const payload: CreateFoodData = {
      name: '雞胸肉',
      brand: '測試品牌',
      calories: 165,
      protein: 31,
      fat: 3.6,
      carbohydrates: 0,
      saturated_fat: 0,
    }

    foodItemAPI.create(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/food-items/', payload)
  })

  it('list 傳送搜尋、scope、排序與分頁參數', () => {
    const params: FoodQueryParams = {
      keyword: '雞肉',
      scope: 'mine',
      sort_by: 'protein',
      order: 'desc',
      page: 3,
      per_page: 24,
    }

    foodItemAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/food-items/', { params })
  })

  it('list 未傳條件時仍保留 params contract，getById 使用指定 endpoint', () => {
    foodItemAPI.list()
    foodItemAPI.getById(17)

    expect(mocks.get).toHaveBeenNthCalledWith(1, '/v1/food-items/', {
      params: undefined,
    })
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/v1/food-items/17')
  })

  it('update 與 delete 使用指定食物 endpoint', () => {
    const payload: UpdateFoodData = {
      name: '香煎雞胸',
      sodium: null,
    }

    foodItemAPI.update(17, payload)
    foodItemAPI.delete(17)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/food-items/17', payload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/food-items/17')
  })
})
