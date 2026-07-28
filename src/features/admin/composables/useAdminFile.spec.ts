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
  useBaseList: vi.fn(),
  warning: vi.fn(),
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
  },
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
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
    queryParams: reactive({ bound_status: 'all', page: 1, per_page: 20 }),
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

    const first = state.deleteFile(9)
    state.changePage(2)
    await state.deleteFile(10)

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
})
