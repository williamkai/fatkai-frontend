import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminModuleAPI } from './systemModule'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('adminModuleAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('listModules 使用 admin modules endpoint', () => {
    adminModuleAPI.listModules()

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/modules/')
  })

  it('updateModule 以 PATCH 傳送可修改欄位', () => {
    const payload = {
      name: 'Finance',
      description: 'Finance module',
      is_active: true,
    }

    adminModuleAPI.updateModule(8, payload)

    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/modules/8', payload)
  })

  it.each([
    ['grantModule', 'grant'],
    ['revokeModule', 'revoke'],
  ] as const)('%s 傳送 module_code', (method, action) => {
    adminModuleAPI[method](7, 'FINANCE')

    expect(mocks.post).toHaveBeenCalledWith(`/v1/admin/modules/users/7/modules/${action}`, {
      module_code: 'FINANCE',
    })
  })

  it('grantModuleBulk 傳送模組代碼與使用者 id 清單', () => {
    adminModuleAPI.grantModuleBulk({ module_code: 'FINANCE', user_ids: [1, 2, 3] })

    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/modules/grant-bulk', {
      module_code: 'FINANCE',
      user_ids: [1, 2, 3],
    })
  })

  it('grantModuleBulk 省略 user_ids 代表全部使用者', () => {
    adminModuleAPI.grantModuleBulk({ module_code: 'FINANCE' })

    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/modules/grant-bulk', {
      module_code: 'FINANCE',
    })
  })

  it('listAccessLogs 傳送查詢條件', () => {
    const params = {
      page: 2,
      per_page: 10,
      status: 'pending',
      module_code: 'FILES',
    }

    adminModuleAPI.listAccessLogs(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/modules/access-logs', {
      params,
    })
  })
})
