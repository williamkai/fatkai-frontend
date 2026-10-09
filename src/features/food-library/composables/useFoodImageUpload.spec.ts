import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem } from '../types'
import { useFoodImageUpload } from './useFoodImageUpload'

const mocks = vi.hoisted(() => ({
  // 純物件（非 Vue ref）：composable 內只讀 .value，見 useExerciseSelector.spec.ts 同類註解。
  isOnline: { value: true },
  uploadImage: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: mocks.isOnline }),
}))

vi.mock('../api', () => ({
  foodItemAPI: {
    uploadImage: mocks.uploadImage,
  },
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

function createFoodItem(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: 1,
    client_uuid: 'food-client-uuid-1',
    display_title: '雞胸肉',
    name: '雞胸肉',
    brand: null,
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    description: null,
    image_url: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 1,
    calories: 120,
    protein: 20,
    fat: 2,
    carbohydrates: 3,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: null,
    is_public: true,
    creator_id: 1,
    parent_id: null,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('useFoodImageUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.isOnline.value = true
  })

  it('離線狀態下不呼叫 API', async () => {
    mocks.isOnline.value = false
    const list = ref<FoodItem[]>([createFoodItem()])
    const { uploadImage } = useFoodImageUpload(list)

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(mocks.uploadImage).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('離線狀態無法上傳圖片，請連上網路後再試')
  })

  it('檔案驗證失敗時不送出上傳', async () => {
    const list = ref<FoodItem[]>([createFoodItem()])
    const { uploadImage } = useFoodImageUpload(list)

    await expect(uploadImage(1, createImageFile('bad.svg', 'image/svg+xml'))).resolves.toBeNull()

    expect(mocks.uploadImage).not.toHaveBeenCalled()
  })

  it('上傳中重複呼叫會被擋下，不會重疊送出第二次請求', async () => {
    let resolveUpload: (value: {
      result: true
      data: { id: number; url: string; filename: string }
    }) => void = () => {}
    mocks.uploadImage.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const list = ref<FoodItem[]>([createFoodItem()])
    const { uploadImage, isUploading } = useFoodImageUpload(list)

    const first = uploadImage(1, createImageFile())
    await Promise.resolve()
    expect(isUploading.value).toBe(true)

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith('目前有圖片上傳進行中，請稍後再試')
    expect(mocks.uploadImage).toHaveBeenCalledTimes(1)

    resolveUpload({ result: true, data: { id: 9, url: '/uploads/new.png', filename: 'photo.png' } })
    await first
  })

  it('成功上傳時樂觀更新對應項目的 image_url 並顯示成功訊息', async () => {
    mocks.uploadImage.mockResolvedValue({
      result: true,
      data: { id: 9, url: '/uploads/chicken.png', filename: 'photo.png' },
    })
    const list = ref<FoodItem[]>([createFoodItem({ id: 1 }), createFoodItem({ id: 2 })])
    const { uploadImage } = useFoodImageUpload(list)

    await expect(uploadImage(1, createImageFile())).resolves.toBe('/uploads/chicken.png')

    expect(mocks.uploadImage).toHaveBeenCalledWith(1, expect.any(File))
    expect(list.value[0]?.image_url).toBe('/uploads/chicken.png')
    expect(list.value[1]?.image_url).toBeNull()
    expect(mocks.success).toHaveBeenCalledWith('圖片上傳成功')
  })

  it('API 業務失敗時顯示後端訊息，不更新 list', async () => {
    mocks.uploadImage.mockResolvedValue({
      result: false,
      data: null,
      message: '只能管理自己 Fork 的代表圖片',
    })
    const list = ref<FoodItem[]>([createFoodItem()])
    const { uploadImage } = useFoodImageUpload(list)

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(list.value[0]?.image_url).toBeNull()
    expect(mocks.error).toHaveBeenCalledWith('只能管理自己 Fork 的代表圖片')
  })

  it('例外拋出時交由 showComposableApiErrorToast 顯示錯誤', async () => {
    const apiError = new Error('network down')
    mocks.uploadImage.mockRejectedValue(apiError)
    const list = ref<FoodItem[]>([createFoodItem()])
    const { uploadImage } = useFoodImageUpload(list)

    await expect(uploadImage(1, createImageFile())).resolves.toBeNull()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(apiError, '圖片上傳失敗')
  })
})
