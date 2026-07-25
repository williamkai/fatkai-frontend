import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createBudgetPayload } from '../test/fixtures'
import { financeBudgetAPI } from './budgets'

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

describe('financeBudgetAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 預設取 100 筆並允許覆寫篩選與分頁', () => {
    financeBudgetAPI.list({ is_active: false, page: 2, per_page: 20 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/budgets/', {
      params: { per_page: 20, is_active: false, page: 2 },
    })
  })

  it('提供單筆與單一／全部啟用中摘要 endpoint', () => {
    financeBudgetAPI.getById(5)
    financeBudgetAPI.getSummary(5)
    financeBudgetAPI.listActiveSummaries()

    expect(mocks.get).toHaveBeenNthCalledWith(1, '/v1/finance/budgets/5')
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/v1/finance/budgets/5/summary')
    expect(mocks.get).toHaveBeenNthCalledWith(3, '/v1/finance/budgets/summaries')
  })

  it('create、update 與 delete 使用正確 payload 和 ID', () => {
    const createPayload = createBudgetPayload()
    const updatePayload = { name: '新版預算', total_limit_amount: null }

    financeBudgetAPI.create(createPayload)
    financeBudgetAPI.update(5, updatePayload)
    financeBudgetAPI.delete(5)

    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/budgets/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/finance/budgets/5', updatePayload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/finance/budgets/5')
  })
})
