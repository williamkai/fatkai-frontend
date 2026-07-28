import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateExerciseData, UpdateExerciseData } from '../types'
import { exerciseAPI } from './index'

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

describe('exerciseAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('create 傳送動作 payload', () => {
    const payload: CreateExerciseData = {
      name: '深蹲',
      part: '腿',
      exercise_type: '槓鈴',
    }

    exerciseAPI.create(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/exercises/', payload)
  })

  it('list 傳送搜尋、scope、排序與分頁條件', () => {
    const params = {
      keyword: '胸',
      scope: 'mine' as const,
      sort_by: 'name' as const,
      order: 'asc' as const,
      page: 2,
      per_page: 12,
    }

    exerciseAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/exercises/', { params })
  })

  it('getById 使用指定動作 endpoint', () => {
    exerciseAPI.getById(9)

    expect(mocks.get).toHaveBeenCalledWith('/v1/exercises/9')
  })

  it('update 與 delete 使用指定動作 endpoint', () => {
    const payload: UpdateExerciseData = {
      name: '羅馬尼亞硬舉',
      part: '腿',
    }

    exerciseAPI.update(9, payload)
    exerciseAPI.delete(9)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/exercises/9', payload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/exercises/9')
  })
})
