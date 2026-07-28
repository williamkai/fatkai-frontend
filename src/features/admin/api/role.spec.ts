import { UserRole } from '@/core/types'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminRoleAPI } from './role'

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

describe('adminRoleAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 讀取系統角色', () => {
    adminRoleAPI.list()

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/roles/')
  })

  it('update 傳送可編輯角色欄位', () => {
    const payload = {
      display_name: '一般會員',
      is_default: true,
      permissions: [UserRole.USER],
    }

    adminRoleAPI.update(2, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/roles/2', payload)
  })
})
