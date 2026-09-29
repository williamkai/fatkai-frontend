import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConfirmAndDeleteOptions } from '@/core/ui/confirmDelete'
import { createAdminFile } from '../test/fixtures'
import { useAdminFile, type UseAdminFileReturn } from './useAdminFile'

const mocks = vi.hoisted(() => ({
  changeBasePage: vi.fn(),
  confirmAndDelete: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  handleDelete: vi.fn(),
  purgeOrphans: vi.fn(),
  success: vi.fn(),
  updatePurpose: vi.fn(),
  upload: vi.fn(),
  useBaseList: vi.fn(),
  warning: vi.fn(),
  writeText: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('../api', () => ({
  adminFileAPI: {
    delete: vi.fn(),
    list: vi.fn(),
    purgeOrphans: mocks.purgeOrphans,
    updatePurpose: mocks.updatePurpose,
    upload: mocks.upload,
  },
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

Object.assign(navigator, { clipboard: { writeText: mocks.writeText } })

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

interface MountedAdminFile {
  state: UseAdminFileReturn
  unmount: () => void
}

function mountAdminFile(): MountedAdminFile {
  mocks.useBaseList.mockReturnValue({
    changePage: mocks.changeBasePage,
    fetchData: mocks.fetchData,
    handleDelete: mocks.handleDelete,
    isLoading: ref(false),
    list: ref([
      createAdminFile(),
      createAdminFile({ filename: 'bound.png', id: 10, is_bound: true }),
    ]),
    queryParams: reactive({
      bound_status: 'all',
      keyword: '',
      media_type: null,
      page: 1,
      per_page: 24,
    }),
    total: ref(2),
  })
  let captured: UseAdminFileReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminFile()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin File composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminFile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.handleDelete.mockResolvedValue(undefined)
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: ConfirmAndDeleteOptions,
      ): Promise<boolean> => {
        const outcome = await run()
        if (outcome === false) return false
        await options.afterSuccess?.()
        return true
      },
    )
  })

  it('掛載載入並依篩選狀態計算標題與本頁孤兒數', async () => {
    const { state, unmount } = mountAdminFile()
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.currentPageOrphanCount.value).toBe(1)
    expect(state.headerSummary.value).toBe('共 2 個檔案')

    state.setBoundStatus('orphan')
    expect(state.queryParams.page).toBe(1)
    expect(state.headerSummary.value).toBe('共 2 個孤兒檔案')
    expect(mocks.fetchData).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('單檔刪除期間阻擋分頁與第二個檔案操作', async () => {
    const deferred = createDeferred<void>()
    mocks.handleDelete.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminFile()

    const first = state.deleteFile(createAdminFile({ id: 9 }))
    state.changePage(2)
    await state.deleteFile(createAdminFile({ id: 10 }))

    expect(state.isDeleting.value).toBe(true)
    expect(state.deletingFileId.value).toBe(9)
    expect(mocks.changeBasePage).not.toHaveBeenCalled()
    expect(mocks.handleDelete).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前有檔案操作進行中，請稍後再試')

    deferred.resolve()
    await first
    expect(state.isDeleting.value).toBe(false)
    expect(state.deletingFileId.value).toBeNull()
    unmount()
  })

  it('孤兒清理 result false 時顯示失敗且不刷新或誤報成功', async () => {
    mocks.purgeOrphans.mockResolvedValue({
      data: { deleted_count: 0 },
      message: '仍有檔案綁定',
      result: false,
    })
    const { state, unmount } = mountAdminFile()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.purgeOrphans()

    expect(mocks.error).toHaveBeenCalledWith('仍有檔案綁定')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(state.isPurging.value).toBe(false)
    unmount()
  })

  it('L-027：孤兒清理有 failed_files 時顯示需人工清理的警告', async () => {
    mocks.purgeOrphans.mockResolvedValue({
      data: { deleted_count: 3, failed_files: ['/uploads/a.png', '/uploads/b.png'] },
      result: true,
    })
    const { state, unmount } = mountAdminFile()
    await flushPromises()

    await state.purgeOrphans()

    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('2 個檔案刪除失敗'))
    unmount()
  })

  it('L-027：failed_files 為空時不顯示警告', async () => {
    mocks.purgeOrphans.mockResolvedValue({
      data: { deleted_count: 3, failed_files: [] },
      result: true,
    })
    const { state, unmount } = mountAdminFile()
    await flushPromises()

    await state.purgeOrphans()

    expect(mocks.warning).not.toHaveBeenCalled()
    unmount()
  })

  it('孤兒清理成功後刷新，進行中阻擋篩選切換', async () => {
    const deferred = createDeferred<{ data: { deleted_count: number }; result: boolean }>()
    mocks.purgeOrphans.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminFile()
    await flushPromises()
    mocks.fetchData.mockClear()

    const pending = state.purgeOrphans()
    state.setBoundStatus('bound')
    expect(state.queryParams.bound_status).toBe('all')

    deferred.resolve({ data: { deleted_count: 2 }, result: true })
    await pending
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.isPurging.value).toBe(false)
    unmount()
  })

  it('上傳前擋下不支援的型別，通過驗證則呼叫 API 並回到第一頁', async () => {
    const { state, unmount } = mountAdminFile()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.uploadFile(new File(['x'], 'a.txt', { type: 'text/plain' }))
    expect(mocks.warning).toHaveBeenCalledWith('僅支援 JPEG、PNG、GIF、WebP 圖片與 MP4、WebM 影片')
    expect(mocks.upload).not.toHaveBeenCalled()

    mocks.upload.mockResolvedValue({ data: createAdminFile(), result: true })
    state.queryParams.page = 3
    const video = new File(['x'], 'clip.mp4', { type: 'video/mp4' })

    await state.uploadFile(video)

    expect(mocks.upload).toHaveBeenCalledWith(video)
    expect(state.queryParams.page).toBe(1)
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('複製的是含 host 的絕對網址，clipboard 失敗時提示手動複製', async () => {
    const { state, unmount } = mountAdminFile()
    await flushPromises()
    const file = createAdminFile({ url: '/v1/files/public/a.png' })

    mocks.writeText.mockResolvedValue(undefined)
    await state.copyFileUrl(file)
    const [copiedUrl] = mocks.writeText.mock.calls[0] ?? []
    expect(copiedUrl).toContain('/v1/files/public/a.png')
    expect(copiedUrl).toMatch(/^https?:\/\//)

    mocks.writeText.mockRejectedValue(new Error('denied'))
    await state.copyFileUrl(file)
    expect(mocks.error).toHaveBeenCalledWith('複製失敗，請手動複製網址')
    unmount()
  })

  it('更新用途成功後刷新列表，進行中阻擋其他檔案操作', async () => {
    const deferred = createDeferred<{ data: unknown; result: boolean }>()
    mocks.updatePurpose.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminFile()
    await flushPromises()
    mocks.fetchData.mockClear()
    const file = createAdminFile()

    const pending = state.setPurpose(file, 'library')
    await state.deleteFile(file)

    expect(mocks.handleDelete).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('目前有檔案操作進行中，請稍後再試')

    deferred.resolve({ data: createAdminFile({ purpose: 'library' }), result: true })
    await pending

    expect(mocks.updatePurpose).toHaveBeenCalledWith(file.id, 'library')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.isUpdatingPurpose.value).toBe(false)
    unmount()
  })

  it('本頁孤兒數不把素材庫檔案算進去', async () => {
    mocks.useBaseList.mockReturnValue({
      changePage: mocks.changeBasePage,
      fetchData: mocks.fetchData,
      handleDelete: mocks.handleDelete,
      isLoading: ref(false),
      list: ref([
        createAdminFile({ id: 1 }),
        createAdminFile({ id: 2, purpose: 'library' }),
        createAdminFile({ id: 3, is_bound: true }),
      ]),
      queryParams: reactive({ bound_status: 'all', page: 1, per_page: 24 }),
      total: ref(3),
    })
    let captured: UseAdminFileReturn | null = null
    const wrapper = mount(
      defineComponent({
        setup() {
          captured = useAdminFile()
          return () => h('div')
        },
      }),
    )
    await flushPromises()
    if (!captured) throw new Error('Admin File composable was not created')

    expect((captured as UseAdminFileReturn).currentPageOrphanCount.value).toBe(1)
    wrapper.unmount()
  })

  it('搜尋會去掉前後空白並回到第一頁', async () => {
    const { state, unmount } = mountAdminFile()
    await flushPromises()
    mocks.fetchData.mockClear()

    state.queryParams.page = 4
    state.keywordInput.value = '  banner  '
    state.searchByKeyword()

    expect(state.queryParams.keyword).toBe('banner')
    expect(state.queryParams.page).toBe(1)
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })
})
