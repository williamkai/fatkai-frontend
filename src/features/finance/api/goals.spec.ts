import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createGoalPayload } from '../test/fixtures'
import { financeGoalAPI } from './goals'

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

describe('financeGoalAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 預設取 100 筆並保留狀態篩選', () => {
    financeGoalAPI.list({ status: 'archived', page: 2 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/goals/', {
      params: { per_page: 100, status: 'archived', page: 2 },
    })
  })

  it('getById、create、update 與 delete 使用正確 endpoint', () => {
    const createPayload = createGoalPayload()
    const updatePayload = { target_amount: '120000', status: 'completed' as const }

    financeGoalAPI.getById(8)
    financeGoalAPI.create(createPayload)
    financeGoalAPI.update(8, updatePayload)
    financeGoalAPI.delete(8)

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/goals/8')
    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/goals/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/finance/goals/8', updatePayload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/finance/goals/8')
  })
})
