import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCatalogImageUpload, type CatalogImageUploadableItem } from './useCatalogImageUpload'

const mocks = vi.hoisted(() => ({
  // 純物件（非 Vue ref）：composable 內只讀 .value，見 useExerciseSelector.spec.ts 同類註解。
  isOnline: { value: true },
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('@/core/offline/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: mocks.isOnline }),
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
    warning: mocks.warning,
    error: mocks.error,
  },
}))

function createImageFile(name = 'photo.png', type = 'image/png', contents = 'image-bytes'): File {
  return new File([contents], name, { type })
}

function createItem(
  overrides: Partial<CatalogImageUploadableItem> = {},
): CatalogImageUploadableItem {
  return { id: 1, image_url: null, ...overrides }
}

describe('useCatalogImageUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.isOnline.value = true
  })

  it('requireOnline 預設為 true，離線時擋下上傳', async () => {
    mocks.isOnline.value = false
    const upload = vi.fn()
    const list = ref([createItem()])
    const { uploadImage } = useCatalogImageUpload({ list, upload })

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(upload).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('離線狀態無法上傳圖片，請連上網路後再試')
  })

  it('requireOnline: false 時離線也照常呼叫上傳（供 admin 後台使用）', async () => {
    mocks.isOnline.value = false
    const upload = vi.fn().mockResolvedValue({ result: true, data: { url: '/uploads/a.png' } })
    const list = ref([createItem()])
    const { uploadImage } = useCatalogImageUpload({ list, upload, requireOnline: false })

    await expect(uploadImage(1, createImageFile())).resolves.toBe('/uploads/a.png')

    expect(upload).toHaveBeenCalledWith(1, expect.any(File))
  })

  it('isBusy() 回傳 true 時擋下上傳，並顯示自訂的 busyMessage', async () => {
    const upload = vi.fn()
    const list = ref([createItem()])
    const { uploadImage } = useCatalogImageUpload({
      list,
      upload,
      isBusy: () => true,
      busyMessage: '目前有圖片操作進行中，請稍後再試',
    })

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(upload).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('目前有圖片操作進行中，請稍後再試')
  })

  it('檔案驗證失敗時不送出上傳', async () => {
    const upload = vi.fn()
    const list = ref([createItem()])
    const { uploadImage } = useCatalogImageUpload({ list, upload })

    await expect(uploadImage(1, createImageFile('bad.svg', 'image/svg+xml'))).resolves.toBeNull()

    expect(upload).not.toHaveBeenCalled()
  })

  it('成功上傳時樂觀更新對應項目的 image_url 並顯示成功訊息', async () => {
    const upload = vi.fn().mockResolvedValue({ result: true, data: { url: '/uploads/squat.png' } })
    const list = ref([createItem({ id: 1 }), createItem({ id: 2 })])
    const { uploadImage } = useCatalogImageUpload({ list, upload })

    await expect(uploadImage(1, createImageFile())).resolves.toBe('/uploads/squat.png')

    expect(list.value[0]?.image_url).toBe('/uploads/squat.png')
    expect(list.value[1]?.image_url).toBeNull()
    expect(mocks.success).toHaveBeenCalledWith('圖片上傳成功')
  })

  it('API 業務失敗時顯示後端訊息，不更新 list', async () => {
    const upload = vi.fn().mockResolvedValue({ result: false, data: null, message: '權限不足' })
    const list = ref([createItem()])
    const { uploadImage } = useCatalogImageUpload({ list, upload })

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(list.value[0]?.image_url).toBeNull()
    expect(mocks.error).toHaveBeenCalledWith('權限不足')
  })

  it('例外拋出時交由 showComposableApiErrorToast 顯示錯誤', async () => {
    const apiError = new Error('network down')
    const upload = vi.fn().mockRejectedValue(apiError)
    const list = ref([createItem()])
    const { uploadImage } = useCatalogImageUpload({ list, upload })

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(apiError, '圖片上傳失敗')
  })
})
