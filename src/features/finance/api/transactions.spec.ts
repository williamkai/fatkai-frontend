import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTransactionPayload } from '../test/fixtures'
import { financeTransactionAPI } from './transactions'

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

describe('financeTransactionAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送完整篩選與分頁參數', () => {
    const params = {
      account_id: 1,
      category_id: 3,
      transaction_type: 'expense' as const,
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      page: 2,
      per_page: 20,
    }

    financeTransactionAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/transactions/', { params })
  })

  it('getById 使用指定 Transaction endpoint', () => {
    financeTransactionAPI.getById(9)

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/transactions/9')
  })

  it('create 與 update 傳送 Transaction payload', () => {
    const createPayload = createTransactionPayload()
    const updatePayload = {
      amount: '150',
      merchant: '晚餐店',
    }

    financeTransactionAPI.create(createPayload)
    financeTransactionAPI.update(9, updatePayload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/transactions/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/finance/transactions/9', updatePayload)
  })

  it('delete 使用 Transaction endpoint', () => {
    financeTransactionAPI.delete(9)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/finance/transactions/9')
  })
})
