import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountPayload } from '../test/fixtures'
import { financeAccountAPI } from './accounts'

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

describe('financeAccountAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 預設取 100 筆，且允許呼叫端覆寫查詢參數', () => {
    financeAccountAPI.list({ page: 2, per_page: 20 })

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/accounts/', {
      params: { page: 2, per_page: 20 },
    })
  })

  it('getById 使用指定 Account endpoint', () => {
    financeAccountAPI.getById(7)

    expect(mocks.get).toHaveBeenCalledWith('/v1/finance/accounts/7')
  })

  it('create 與 update 傳送 Account payload', () => {
    const createPayload = createAccountPayload()
    const updatePayload = { name: '主要帳戶', note: '更新備註' }

    financeAccountAPI.create(createPayload)
    financeAccountAPI.update(7, updatePayload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/accounts/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/finance/accounts/7', updatePayload)
  })

  it('delete 使用 Account endpoint', () => {
    financeAccountAPI.delete(7)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/finance/accounts/7')
  })

  it('close 傳送可選轉移目標', () => {
    financeAccountAPI.close(7, { transfer_to_account_id: 8 })

    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/accounts/7/close', {
      transfer_to_account_id: 8,
    })
  })

  it('partition 使用父帳 ID 並傳送子帳與撥款資料', () => {
    const payload = {
      name: '旅遊基金',
      note: '日本旅遊',
      allocate_amount: '5000',
    }

    financeAccountAPI.partition(7, payload)

    expect(mocks.post).toHaveBeenCalledWith('/v1/finance/accounts/7/partition', payload)
  })
})
