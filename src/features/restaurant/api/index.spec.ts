import { beforeEach, describe, expect, it, vi } from 'vitest'

import { adminMenuItemAPI } from './index'

const mocks = vi.hoisted(() => ({ patch: vi.fn() }))
vi.mock('@/core/http/request', () => ({ default: { patch: mocks.patch } }))

describe('adminMenuItemAPI.upload', () => {
  beforeEach(() => vi.clearAllMocks())

  it('以 multipart file 呼叫菜色圖片 PATCH，關閉上傳逾時（G2）', async () => {
    const file = new File(['image'], 'menu.png', { type: 'image/png' })
    const response = { result: true, data: { id: 30, url: '/menu.png', filename: 'menu.png' } }
    mocks.patch.mockResolvedValueOnce(response)

    await expect(adminMenuItemAPI.upload(7, file)).resolves.toEqual(response)

    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(
      '/v1/admin/restaurant/menu-items/7/image',
      expect.any(FormData),
      { timeout: 0, headers: { 'Content-Type': 'multipart/form-data' } },
    )
    const body: FormData = mocks.patch.mock.calls[0]?.[1]
    expect(body.get('file')).toBe(file)
    expect([...body.keys()]).toEqual(['file'])
  })
})
