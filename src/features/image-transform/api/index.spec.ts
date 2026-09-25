import { beforeEach, describe, expect, it, vi } from 'vitest'
import { imageTransformAPI } from './index'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: { get: mocks.get, post: mocks.post },
}))

describe('imageTransformAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 帶分頁參數', () => {
    void imageTransformAPI.list({ page: 2, per_page: 20 })
    expect(mocks.get).toHaveBeenCalledWith('/v1/image-transforms', {
      params: { page: 2, per_page: 20 },
    })
  })

  it('getById 打單筆路徑', () => {
    void imageTransformAPI.getById(12)
    expect(mocks.get).toHaveBeenCalledWith('/v1/image-transforms/12')
  })

  it('create 以 multipart FormData 送出 file 與 style', () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    void imageTransformAPI.create({ file, style: 'cartoon' })

    const [url, body, config] = mocks.post.mock.calls[0] as [string, FormData, unknown]
    expect(url).toBe('/v1/image-transforms')
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('file')).toBeInstanceOf(File)
    expect(body.get('style')).toBe('cartoon')
    expect(config).toEqual({ timeout: 0, headers: { 'Content-Type': 'multipart/form-data' } })
  })
})
