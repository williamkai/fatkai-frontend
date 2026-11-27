import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { createAdminFood } from '../test/fixtures'
import { useAdminFood, type UseAdminFoodReturn } from './useAdminFood'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  fetchData: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  syncForkImages: vi.fn(),
  bulkSyncForkImages: vi.fn(),
  confirm: vi.fn(),
  info: vi.fn(),
  upload: vi.fn(),
  useBaseList: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api/fooditems', () => ({
  adminFoodItemsAPI: {
    list: vi.fn(),
    syncForkImages: mocks.syncForkImages,
    bulkSyncForkImages: mocks.bulkSyncForkImages,
    upload: mocks.upload,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    info: mocks.info,
    success: mocks.success,
    warning: mocks.warning,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

interface MountedAdminFood {
  state: UseAdminFoodReturn
  unmount: () => void
}

function mountAdminFood(): MountedAdminFood {
  mocks.useBaseList.mockReturnValue({
    changePage: vi.fn(),
    fetchData: mocks.fetchData,
    handleSearch: vi.fn(),
    isLoading: ref(false),
    list: ref([createAdminFood()]),
    queryParams: reactive({ page: 1, per_page: 10 }),
    total: ref(1),
  })
  let captured: UseAdminFoodReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminFood()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin Food composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminFood', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchData.mockResolvedValue(undefined)
  })

  it('以後台篩選預設值建立列表並在掛載時載入', async () => {
    const { unmount } = mountAdminFood()
    await flushPromises()

    expect(mocks.useBaseList.mock.calls[0]?.[1]).toEqual({
      creator_id: null,
      is_public: null,
      keyword: '',
      order: 'desc',
      page: 1,
      per_page: 10,
      sort_by: 'updated_at',
    })
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('圖片上傳防重入，成功後更新本地食物圖片', async () => {
    const deferred = createDeferred<{
      data: { filename: string; id: number; url: string }
      result: boolean
    }>()
    mocks.upload.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminFood()

    const first = state.uploadImage(5, new File(['a'], 'food.png', { type: 'image/png' }))
    await state.syncImages(5)

    expect(mocks.syncForkImages).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('目前有圖片操作進行中，請稍後再試')
    deferred.resolve({ data: { filename: 'food.png', id: 5, url: '/food.png' }, result: true })
    await first

    expect(state.foodList.value[0]?.image_url).toBe('/food.png')
    expect(mocks.success).toHaveBeenCalledWith('圖片上傳成功')
    unmount()
  })

  it('同步 result false 與上傳 transport error 都不誤報成功', async () => {
    mocks.syncForkImages.mockResolvedValue({
      data: { updated_count: 0 },
      message: '沒有公開圖片',
      result: false,
    })
    mocks.upload.mockRejectedValue(new Error('offline'))
    const { state, unmount } = mountAdminFood()

    await state.syncImages(5)
    await state.uploadImage(5, new File(['a'], 'food.png', { type: 'image/png' }))

    expect(mocks.error).toHaveBeenCalledWith('沒有公開圖片')
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'offline' }),
      '圖片上傳失敗',
    )
    expect(state.isSyncing.value).toBe(false)
    expect(state.isUploading.value).toBe(false)
    unmount()
  })

  it('圖片格式或大小不合規時，送出前即擋下並提示，不呼叫上傳 API', async () => {
    const { state, unmount } = mountAdminFood()

    await expect(
      state.uploadImage(5, new File(['a'], 'food.txt', { type: 'text/plain' })),
    ).resolves.toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith('僅支援 JPG／PNG／GIF／WebP／AVIF 圖片')
    expect(mocks.upload).not.toHaveBeenCalled()

    const oversized = new File([new Uint8Array(11 * 1024 * 1024)], 'big.png', {
      type: 'image/png',
    })
    await expect(state.uploadImage(5, oversized)).resolves.toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith('圖片大小超過限制（最大 10 MB）')
    expect(mocks.upload).not.toHaveBeenCalled()
    unmount()
  })

  it('批量同步先預覽，確認後才實際寫入', async () => {
    mocks.bulkSyncForkImages
      .mockResolvedValueOnce({ data: { dry_run: true, updated_count: 3 }, result: true })
      .mockResolvedValueOnce({ data: { dry_run: false, updated_count: 3 }, result: true })
    mocks.confirm.mockResolvedValue('confirm')
    const { state, unmount } = mountAdminFood()

    await state.bulkSyncImages('食物')

    expect(mocks.bulkSyncForkImages).toHaveBeenNthCalledWith(1, true)
    expect(mocks.bulkSyncForkImages).toHaveBeenNthCalledWith(2, false)
    expect(mocks.success).toHaveBeenCalledWith('批量同步完成！已更新 3 個 Fork 的圖片')
    expect(state.isSyncing.value).toBe(false)
    unmount()
  })

  it('批量同步逾時或斷線時提示結果未確定，並釋放同步狀態', async () => {
    const error = new AppError({ message: 'timeout', code: 'UNKNOWN', status: 0, handled: false })
    mocks.bulkSyncForkImages.mockRejectedValueOnce(error)
    const { state, unmount } = mountAdminFood()

    await state.bulkSyncImages('食物')

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '連線逾時或中斷，批量同步結果未確定，請重新預覽確認',
    )
    expect(state.isSyncing.value).toBe(false)
    unmount()
  })

  it('批量同步取消確認或無缺口時不寫入', async () => {
    mocks.bulkSyncForkImages
      .mockResolvedValueOnce({ data: { dry_run: true, updated_count: 2 }, result: true })
      .mockResolvedValueOnce({ data: { dry_run: true, updated_count: 0 }, result: true })
    mocks.confirm.mockRejectedValue('cancel')
    const { state, unmount } = mountAdminFood()

    await state.bulkSyncImages('食物')
    await state.bulkSyncImages('食物')

    expect(mocks.bulkSyncForkImages).toHaveBeenCalledTimes(2)
    expect(mocks.bulkSyncForkImages).not.toHaveBeenCalledWith(false)
    expect(mocks.info).toHaveBeenCalledWith('沒有需要同步的食物圖片')
    expect(state.isSyncing.value).toBe(false)
    unmount()
  })
})
