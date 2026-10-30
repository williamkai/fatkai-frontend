import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FILE_UPLOAD_TIMEOUT_MS, fileAPI } from './index'

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    post: mocks.post,
  },
}))

describe('fileAPI.upload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('以 multipart FormData 傳送原始 File，並改用 5 分鐘上傳 timeout', () => {
    const file = new File(['image-bytes'], 'photo.png', { type: 'image/png' })

    fileAPI.upload(file)

    expect(mocks.post).toHaveBeenCalledTimes(1)
    const [url, body, config] = mocks.post.mock.calls[0] ?? []
    expect(url).toBe('/v1/files/upload')
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get('file')).toBe(file)
    expect(config).toEqual({
      timeout: FILE_UPLOAD_TIMEOUT_MS,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  })
})
