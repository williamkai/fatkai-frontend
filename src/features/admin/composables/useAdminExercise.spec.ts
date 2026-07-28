import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminExercise } from '../test/fixtures'
import { useAdminExercise, type UseAdminExerciseReturn } from './useAdminExercise'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  fetchData: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  syncForkImages: vi.fn(),
  upload: vi.fn(),
  useBaseList: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api/exercises', () => ({
  adminExercisesAPI: {
    list: vi.fn(),
    syncForkImages: mocks.syncForkImages,
    upload: mocks.upload,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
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

interface MountedAdminExercise {
  state: UseAdminExerciseReturn
  unmount: () => void
}

function mountAdminExercise(): MountedAdminExercise {
  const exerciseList = ref([createAdminExercise()])
  mocks.useBaseList.mockReturnValue({
    changePage: vi.fn(),
    fetchData: mocks.fetchData,
    handleSearch: vi.fn(),
    isLoading: ref(false),
    list: exerciseList,
    queryParams: reactive({ page: 1, per_page: 10 }),
    total: ref(1),
  })
  let captured: UseAdminExerciseReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminExercise()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin Exercise composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminExercise', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchData.mockResolvedValue(undefined)
  })

  it('以後台篩選預設值建立列表並在掛載時載入', async () => {
    const { unmount } = mountAdminExercise()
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

  it('圖片上傳期間阻擋第二個圖片操作，成功後更新本地圖片', async () => {
    const deferred = createDeferred<{
      data: { filename: string; id: number; url: string }
      result: boolean
    }>()
    mocks.upload.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminExercise()

    const first = state.uploadImage(3, new File(['a'], 'a.png', { type: 'image/png' }))
    const second = await state.uploadImage(3, new File(['b'], 'b.png'))

    expect(state.isUploading.value).toBe(true)
    expect(second).toBe(false)
    expect(mocks.upload).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前有圖片操作進行中，請稍後再試')

    deferred.resolve({ data: { filename: 'a.png', id: 3, url: '/a.png' }, result: true })
    await first
    expect(state.exerciseList.value[0]?.image_url).toBe('/a.png')
    expect(mocks.success).toHaveBeenCalledWith('圖片上傳成功')
    expect(state.isUploading.value).toBe(false)
    unmount()
  })

  it('上傳業務失敗與 transport error 使用各自的單一回饋', async () => {
    mocks.upload
      .mockResolvedValueOnce({ data: null, message: '格式不支援', result: false })
      .mockRejectedValueOnce(new Error('offline'))
    const { state, unmount } = mountAdminExercise()

    await expect(
      state.uploadImage(3, new File(['a'], 'a.png', { type: 'image/png' })),
    ).resolves.toBe(false)
    await expect(
      state.uploadImage(3, new File(['b'], 'b.png', { type: 'image/png' })),
    ).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith('格式不支援')
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'offline' }),
      '圖片上傳失敗',
    )
    unmount()
  })

  it('圖片格式或大小不合規時，送出前即擋下並提示，不呼叫上傳 API', async () => {
    const { state, unmount } = mountAdminExercise()

    await expect(
      state.uploadImage(3, new File(['a'], 'a.txt', { type: 'text/plain' })),
    ).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith('僅支援 JPEG、PNG、GIF、WebP 圖片')
    expect(mocks.upload).not.toHaveBeenCalled()

    const oversized = new File([new Uint8Array(51 * 1024 * 1024)], 'big.png', {
      type: 'image/png',
    })
    await expect(state.uploadImage(3, oversized)).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith('圖片大小超過限制（最大 50 MB）')
    expect(mocks.upload).not.toHaveBeenCalled()
    unmount()
  })

  it('同步成功顯示更新數，並於失敗後釋放同步鎖', async () => {
    mocks.syncForkImages
      .mockResolvedValueOnce({ data: { updated_count: 4 }, result: true })
      .mockRejectedValueOnce(new Error('sync failed'))
    const { state, unmount } = mountAdminExercise()

    await state.syncImages(3)
    await state.syncImages(3)

    expect(mocks.success).toHaveBeenCalledWith('同步完成！已更新 4 個 Fork 的圖片')
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'sync failed' }),
      '同步失敗',
    )
    expect(state.isSyncing.value).toBe(false)
    unmount()
  })
})
