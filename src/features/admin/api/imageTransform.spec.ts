import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createGenerationParams } from '../test/fixtures'
import { adminImageTransformAPI } from './imageTransform'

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

describe('adminImageTransformAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('風格 CRUD 打對應的 method 與路徑', () => {
    const params = createGenerationParams()
    adminImageTransformAPI.listStyles()
    adminImageTransformAPI.createStyle({ code: 'watercolor', name: '水彩', params })
    adminImageTransformAPI.updateStyle(3, { is_active: false })
    adminImageTransformAPI.deleteStyle(3)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/image-transform/styles')
    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/image-transform/styles', {
      code: 'watercolor',
      name: '水彩',
      params,
    })
    expect(mocks.patch).toHaveBeenCalledWith('/v1/admin/image-transform/styles/3', {
      is_active: false,
    })
    expect(mocks.delete).toHaveBeenCalledWith('/v1/admin/image-transform/styles/3')
  })

  it('listModels 打模型清單路徑', () => {
    adminImageTransformAPI.listModels()

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/image-transform/models')
  })

  it('createTrial 以 multipart 送出 file 與 JSON 字串的 params', () => {
    const file = new File(['image'], 'a.png', { type: 'image/png' })
    const params = createGenerationParams({ seed: 7 })

    adminImageTransformAPI.createTrial(file, params)

    const [path, payload, config] = mocks.post.mock.calls[0] as [string, FormData, unknown]
    expect(path).toBe('/v1/admin/image-transform/trials')
    expect(payload.get('file')).toBe(file)
    expect(JSON.parse(payload.get('params') as string)).toEqual(params)
    expect(config).toEqual({
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
    })
  })
})
