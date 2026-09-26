import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActivityLevel } from '@/features/body-metric/types'
import type { CreateBodyMetricData, UpdateBodyMetricData } from '../types'
import { bodyMetricAPI } from './index'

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

describe('bodyMetricAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('create 傳送 Body Metric payload', () => {
    const payload: CreateBodyMetricData = {
      record_date: '2026-07-25',
      weight: 70.5,
      height: 175,
      body_fat: 18,
      activity_level: ActivityLevel.MODERATE,
    }

    bodyMetricAPI.create(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/body-metrics/', payload)
  })

  it('list 傳送日期區間與分頁條件', () => {
    const params = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      page: 2,
      per_page: 100,
    }

    bodyMetricAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/body-metrics/', { params })
  })

  it('get_latest 傳送 as_of_date', () => {
    bodyMetricAPI.get_latest({ as_of_date: '2026-07-25' })

    expect(mocks.get).toHaveBeenCalledWith('/v1/body-metrics/latest', {
      params: { as_of_date: '2026-07-25' },
    })
  })

  it('update 與 delete 使用指定 Body Metric endpoint', () => {
    const payload: UpdateBodyMetricData = {
      weight: 69.8,
      height: null,
    }

    bodyMetricAPI.update(9, payload)
    bodyMetricAPI.delete(9)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/body-metrics/9', payload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/body-metrics/9')
  })
})
