import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAdminShopImageUpload } from './useAdminShopImageUpload'

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/features/file/api', () => ({ fileAPI: { upload: mocks.upload } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({ ElMessage: { warning: mocks.warning, error: mocks.error } }))

const png = (name: string): File => new File(['x'], name, { type: 'image/png' })

describe('useAdminShopImageUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('依選取順序逐張上傳，回傳檔案 id 與網址', async () => {
    mocks.upload
      .mockResolvedValueOnce({ result: true, data: { id: 1, url: '/a.png', filename: 'a.png' } })
      .mockResolvedValueOnce({ result: true, data: { id: 2, url: '/b.png', filename: 'b.png' } })
    const state = useAdminShopImageUpload()

    const uploaded = await state.uploadImages([png('a.png'), png('b.png')])

    expect(uploaded).toEqual([
      { file_id: 1, url: '/a.png' },
      { file_id: 2, url: '/b.png' },
    ])
    expect(mocks.upload.mock.calls.map((call) => (call[0] as File).name)).toEqual([
      'a.png',
      'b.png',
    ])
    expect(state.isUploading.value).toBe(false)
  })

  it('不合規的檔案不上傳並提示，其餘照常上傳', async () => {
    mocks.upload.mockResolvedValueOnce({ result: true, data: { id: 3, url: '/c.png' } })
    const state = useAdminShopImageUpload()
    const text = new File(['x'], 'note.txt', { type: 'text/plain' })

    const uploaded = await state.uploadImages([text, png('c.png')])

    expect(uploaded).toEqual([{ file_id: 3, url: '/c.png' }])
    expect(mocks.upload).toHaveBeenCalledOnce()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('note.txt'))
  })

  it.each([undefined, '檔案過大'])(
    '單張語意失敗顯示後端訊息或 fallback，不中斷後續上傳：%s',
    async (message: string | undefined) => {
      mocks.upload
        .mockResolvedValueOnce({ result: false, message })
        .mockResolvedValueOnce({ result: true, data: { id: 4, url: '/d.png' } })
      const state = useAdminShopImageUpload()

      const uploaded = await state.uploadImages([png('bad.png'), png('d.png')])

      expect(uploaded).toEqual([{ file_id: 4, url: '/d.png' }])
      expect(mocks.error).toHaveBeenCalledWith(message ?? 'bad.png 上傳失敗')
    },
  )

  it('單張例外交給共用錯誤提示，loading 解除', async () => {
    const error = new Error('network')
    mocks.upload.mockRejectedValueOnce(error)
    const state = useAdminShopImageUpload()

    expect(await state.uploadImages([png('e.png')])).toEqual([])

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, 'e.png 上傳失敗')
    expect(state.isUploading.value).toBe(false)
  })

  it('上傳中再次呼叫會被擋下並提示', async () => {
    let resolveUpload!: (response: { result: boolean; data: { id: number; url: string } }) => void
    mocks.upload.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const state = useAdminShopImageUpload()
    const pending = state.uploadImages([png('f.png')])
    expect(state.isUploading.value).toBe(true)

    expect(await state.uploadImages([png('g.png')])).toEqual([])
    expect(mocks.warning).toHaveBeenCalledWith('圖片上傳中，請稍後再試')

    resolveUpload({ result: true, data: { id: 6, url: '/f.png' } })
    expect(await pending).toEqual([{ file_id: 6, url: '/f.png' }])
  })
})
