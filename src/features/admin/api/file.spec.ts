import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminFileAPI } from './file'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    delete: mocks.delete,
    get: mocks.get,
  },
}))

describe('adminFileAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送綁定狀態與分頁參數', () => {
    const params = { bound_status: 'orphan' as const, page: 2, per_page: 20 }

    adminFileAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/files/', { params })
  })

  it('delete 刪除指定檔案', () => {
    adminFileAPI.delete(9)

    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/files/9')
  })

  it('purgeOrphans 使用獨立的全系統清理 endpoint', () => {
    adminFileAPI.purgeOrphans()

    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/files/purge-orphans')
  })
})
