import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminFileAPI } from './file'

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

describe('adminFileAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送綁定狀態與分頁參數', () => {
    const params = { bound_status: 'orphan' as const, page: 2, per_page: 20 }

    adminFileAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/files/', { params })
  })

  it('upload 以 multipart 送出且關閉 timeout，避免大影片被全域 timeout 中斷', () => {
    const file = new File(['x'], 'clip.mp4', { type: 'video/mp4' })

    adminFileAPI.upload(file)

    const [url, formData, config] = mocks.post.mock.calls[0] ?? []
    expect(url).toBe('/v1/admin/files/upload')
    expect((formData as FormData).get('file')).toBe(file)
    expect(config).toEqual({
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
    })
  })

  it('updatePurpose 以 PATCH 更新單一檔案用途', () => {
    adminFileAPI.updatePurpose(9, 'library')

    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/files/9', { purpose: 'library' })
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
