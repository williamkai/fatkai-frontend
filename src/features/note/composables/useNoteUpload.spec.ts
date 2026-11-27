import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { useNoteUpload } from './useNoteUpload'

const mocks = vi.hoisted(() => ({
  canUpload: true,
  hasModule: vi.fn(),
  success: vi.fn(),
  upload: vi.fn(),
}))

vi.mock('@/features/file/api', () => ({
  fileAPI: {
    upload: mocks.upload,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    hasModule: mocks.hasModule,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
  },
}))

function createImageFile(name = 'photo.png', type = 'image/png', contents = 'image-bytes'): File {
  return new File([contents], name, { type })
}

describe('useNoteUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.canUpload = true
    mocks.hasModule.mockImplementation(() => mocks.canUpload)
  })

  it('缺少 FILES Module 時不呼叫 API，並回傳可顯示的 inline 錯誤', async () => {
    mocks.canUpload = false
    const upload = useNoteUpload()

    await expect(upload.uploadImage(createImageFile())).resolves.toEqual({
      markdown: null,
      error: '貼圖／上傳圖片需先開通檔案模組（FILES）',
    })

    expect(upload.canUploadImages.value).toBe(false)
    expect(mocks.upload).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
  })

  it.each([
    {
      file: createImageFile('empty.png', 'image/png', ''),
      error: '不能上傳空白圖片檔案',
    },
    {
      file: createImageFile('document.svg', 'image/svg+xml'),
      error: '僅支援 JPG／PNG／GIF／WebP／AVIF 圖片',
    },
  ])('檔案驗證失敗時不送出上傳：$error', async ({ file, error }) => {
    const upload = useNoteUpload()

    await expect(upload.uploadImage(file)).resolves.toEqual({
      markdown: null,
      error,
    })

    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it('成功上傳時清理不可信任檔名、編碼 URL 括號並只顯示一則成功訊息', async () => {
    const file = createImageFile('my [photo](1)<script>&.png')
    mocks.upload.mockResolvedValue({
      result: true,
      data: {
        id: 9,
        filename: file.name,
        url: '/uploads/photo(1).png',
      },
    })
    const upload = useNoteUpload()

    await expect(upload.uploadImage(file)).resolves.toEqual({
      markdown: '![my photo1script](http://localhost:8000/uploads/photo%281%29.png)\n',
      error: null,
    })

    expect(mocks.upload).toHaveBeenCalledWith(file)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledWith('圖片上傳成功')
  })

  it('後端回傳非 HTTP(S) URL 時拒絕插入 Markdown', async () => {
    mocks.upload.mockResolvedValue({
      result: true,
      data: {
        id: 9,
        filename: 'photo.png',
        url: 'data:text/html,<script>alert(1)</script>',
      },
    })
    const upload = useNoteUpload()

    await expect(upload.uploadImage(createImageFile())).resolves.toEqual({
      markdown: null,
      error: '伺服器回傳了無效的圖片網址',
    })

    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('API 業務失敗時保留後端訊息供 Vditor inline 顯示', async () => {
    mocks.upload.mockResolvedValue({
      result: false,
      data: null,
      message: '儲存空間不足',
    })
    const upload = useNoteUpload()

    await expect(upload.uploadImage(createImageFile())).resolves.toEqual({
      markdown: null,
      error: '儲存空間不足',
    })

    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('AppError 保留攔截器訊息，未知錯誤使用穩定 fallback 且不重複 toast', async () => {
    const appError = new AppError({
      message: '上傳服務暫時不可用',
      code: 'SYS_UNAVAILABLE',
      status: 503,
      handled: true,
    })
    mocks.upload.mockRejectedValueOnce(appError).mockRejectedValueOnce(new Error('Network'))
    const upload = useNoteUpload()

    await expect(upload.uploadImage(createImageFile())).resolves.toEqual({
      markdown: null,
      error: '上傳服務暫時不可用',
    })
    await expect(upload.uploadImage(createImageFile())).resolves.toEqual({
      markdown: null,
      error: '圖片上傳發生未預期錯誤',
    })

    expect(mocks.success).not.toHaveBeenCalled()
  })
})
