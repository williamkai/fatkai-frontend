import { beforeEach, describe, expect, it, vi } from 'vitest'
import { imageTransformAPI } from './index'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: { get: mocks.get, post: mocks.post, delete: mocks.delete },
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

  it('delete 呼叫 Job 刪除路徑並回傳布林結果', async () => {
    const response = { result: true, data: true }
    mocks.delete.mockResolvedValue(response)

    expect(await imageTransformAPI.delete(12)).toEqual(response)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/image-transforms/12')
  })

  it('getOptions 打選項路徑', () => {
    void imageTransformAPI.getOptions()
    expect(mocks.get).toHaveBeenCalledWith('/v1/image-transforms/options')
  })

  it('create 以 multipart FormData 送出 file、style_id 與可調參數', () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    void imageTransformAPI.create({
      file,
      style_id: 3,
      strength: 0.55,
      steps: 20,
      guidance_scale: 7.5,
      seed: 42,
    })

    const [url, body, config] = mocks.post.mock.calls[0] as [string, FormData, unknown]
    expect(url).toBe('/v1/image-transforms')
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('file')).toBeInstanceOf(File)
    expect(body.get('style_id')).toBe('3')
    expect(body.get('strength')).toBe('0.55')
    expect(body.get('steps')).toBe('20')
    expect(body.get('guidance_scale')).toBe('7.5')
    expect(body.get('seed')).toBe('42')
    expect(body.has('style')).toBe(false)
    expect(config).toEqual({ timeout: 300_000, headers: { 'Content-Type': 'multipart/form-data' } })
  })

  it('create 只送有帶值的參數，省略的交給後端沿用風格預設', () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    void imageTransformAPI.create({ file, style_id: 3, steps: 25 })

    const [, body] = mocks.post.mock.calls[0] as [string, FormData, unknown]
    expect(body.get('steps')).toBe('25')
    expect(body.has('strength')).toBe(false)
    expect(body.has('guidance_scale')).toBe(false)
    expect(body.has('seed')).toBe(false)
  })
})
