import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  CreateLifeCalculatorPersonData,
  CreateLifeGoalData,
  UpdateLifeCalculatorPersonData,
  UpdateLifeGoalData,
} from '../types'
import { lifeCalculatorPersonAPI, lifeGoalAPI } from './index'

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

describe('lifeCalculatorPersonAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 呼叫追蹤對象清單 endpoint', () => {
    lifeCalculatorPersonAPI.list()

    expect(mocks.get).toHaveBeenCalledWith('/v1/life-calculator/people/')
  })

  it('create 傳送新增追蹤對象 payload', () => {
    const payload: CreateLifeCalculatorPersonData = {
      relation_label: '媽媽',
      birthday: '1970-01-01',
      gender: 'F',
    }

    lifeCalculatorPersonAPI.create(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/life-calculator/people/', payload)
  })

  it('update 傳送指定追蹤對象的更新 payload', () => {
    const payload: UpdateLifeCalculatorPersonData = { relation_label: '阿公' }

    lifeCalculatorPersonAPI.update(3, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/life-calculator/people/3', payload)
  })

  it('delete 使用指定追蹤對象 endpoint', () => {
    lifeCalculatorPersonAPI.delete(3)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/life-calculator/people/3')
  })
})

describe('lifeGoalAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 未帶查詢條件時仍呼叫目標清單 endpoint', () => {
    lifeGoalAPI.list()

    expect(mocks.get).toHaveBeenCalledWith('/v1/life-calculator/goals/', { params: undefined })
  })

  it('list 帶 person_id/status/分頁條件時一併傳送', () => {
    const params = { person_id: 3, status: 'in_progress' as const, page: 2, per_page: 20 }

    lifeGoalAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/life-calculator/goals/', { params })
  })

  it('create 傳送新增目標 payload', () => {
    const payload: CreateLifeGoalData = { title: '學會彈鋼琴' }

    lifeGoalAPI.create(payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/life-calculator/goals/', payload)
  })

  it('update 傳送指定目標的更新 payload', () => {
    const payload: UpdateLifeGoalData = { status: 'done' }

    lifeGoalAPI.update(5, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/life-calculator/goals/5', payload)
  })

  it('delete 使用指定目標 endpoint', () => {
    lifeGoalAPI.delete(5)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/life-calculator/goals/5')
  })
})
