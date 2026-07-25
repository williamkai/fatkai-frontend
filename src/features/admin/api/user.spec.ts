import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminUserAPI } from './user'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
    patch: mocks.patch,
  },
}))

describe('adminUserAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送分頁與篩選參數到 admin users endpoint', () => {
    const params = {
      keyword: 'william',
      is_active: true,
      role_id: 2,
      page: 3,
      per_page: 10,
    }

    adminUserAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/users/', { params })
  })

  it('updateStatus 以 PATCH 傳送目標 User 的 Role／啟用狀態', () => {
    const payload = {
      role_id: 1,
      is_active: false,
    }

    adminUserAPI.updateStatus(7, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/users/7/status', payload)
  })
})
