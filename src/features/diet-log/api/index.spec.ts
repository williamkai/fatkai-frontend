import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BatchCreateDietLogData, CreateDietLogData, UpdateDietLogData } from '../types'
import { dietLogAPI } from './index'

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

describe('dietLogAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('create 與 createBatch 使用正確 endpoint 與 payload', () => {
    const item: CreateDietLogData = {
      food_item_id: 1,
      serving_count: 1.5,
      meal_type: 'lunch',
      record_at: '2026-07-25T04:00:00Z',
    }
    const batch: BatchCreateDietLogData = { items: [item] }

    dietLogAPI.create(item)
    dietLogAPI.createBatch(batch)

    expect(mocks.post).toHaveBeenNthCalledWith(1, '/v1/diet-logs/', item)
    expect(mocks.post).toHaveBeenNthCalledWith(2, '/v1/diet-logs/batch', batch)
  })

  it.each([
    ['list', '/v1/diet-logs/'],
    ['getSummary', '/v1/diet-logs/summary'],
  ] as const)('%s 傳送日期、餐別與分頁條件', (method, endpoint) => {
    const params = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      meal_type: 'dinner' as const,
      page: 2,
      per_page: 20,
    }

    dietLogAPI[method](params)

    expect(mocks.get).toHaveBeenCalledWith(endpoint, { params })
  })

  it('update 與 delete 使用指定 Diet Log endpoint', () => {
    const payload: UpdateDietLogData = {
      serving_count: 2,
      meal_type: 'dinner',
    }

    dietLogAPI.update(9, payload)
    dietLogAPI.delete(9)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/diet-logs/9', payload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/diet-logs/9')
  })

  it('getDashboard 傳送 target_date', () => {
    dietLogAPI.getDashboard({ target_date: '2026-07-25' })

    expect(mocks.get).toHaveBeenCalledWith('/v1/diet-logs/dashboard', {
      params: { target_date: '2026-07-25' },
    })
  })
})
