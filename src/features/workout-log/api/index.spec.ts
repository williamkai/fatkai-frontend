import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateWorkoutLogData, UpdateWorkoutLogData } from '../types'
import { workoutLogAPI } from './index'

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

describe('workoutLogAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('create 與 update 傳送 Session payload', () => {
    const createPayload: CreateWorkoutLogData = {
      title: '腿部訓練',
      start_time: '2026-07-25T04:00:00Z',
      end_time: '2026-07-25T05:00:00Z',
      sets: [{ exercise_id: 1, weight: 100, reps: 5 }],
    }
    const updatePayload: UpdateWorkoutLogData = {
      title: '腿部訓練（更新）',
      sets: [{ exercise_id: 1, weight: 105, reps: 5 }],
    }

    workoutLogAPI.create(createPayload)
    workoutLogAPI.update(9, updatePayload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/workout-logs/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/workout-logs/9', updatePayload)
  })

  it('list 傳送 range、keyword 與分頁條件', () => {
    const params = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      keyword: '腿',
      page: 2,
      per_page: 100,
    }

    workoutLogAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/workout-logs/', { params })
  })

  it('delete 使用指定 Workout Log endpoint', () => {
    workoutLogAPI.delete(9)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/workout-logs/9')
  })

  it('getFiltersMetadata 傳送必要日期區間', () => {
    const params = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
    }

    workoutLogAPI.getFiltersMetadata(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/workout-logs/filters/metadata', {
      params,
    })
  })

  it('getDashboard 以 POST 傳送聚合條件', () => {
    const payload = {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      exercise_ids: [1, 2],
      min_weight_thresholds: { 1: 100 },
    }

    workoutLogAPI.getDashboard(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/workout-logs/dashboard', payload)
  })
})
