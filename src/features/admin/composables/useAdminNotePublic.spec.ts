import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminNoteListItem } from '../test/fixtures'
import { useAdminNotePublic, type UseAdminNotePublicReturn } from './useAdminNotePublic'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  confirm: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  handleSearch: vi.fn(),
  listPublic: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  takedown: vi.fn(),
  useBaseList: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('../api', () => ({
  adminNoteAPI: {
    listPublic: mocks.listPublic,
    takedown: mocks.takedown,
  },
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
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

interface MountedAdminNotePublic {
  state: UseAdminNotePublicReturn
  unmount: () => void
}

function mountAdminNotePublic(): MountedAdminNotePublic {
  mocks.useBaseList.mockReturnValue({
    changePage: mocks.changePage,
    fetchData: mocks.fetchData,
    handleSearch: mocks.handleSearch,
    isLoading: ref(false),
    list: ref([createAdminNoteListItem()]),
    queryParams: reactive({ keyword: '', page: 1, per_page: 20 }),
    total: ref(1),
  })
  let captured: UseAdminNotePublicReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminNotePublic()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin note public composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminNotePublic', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.confirm.mockResolvedValue('confirm')
    mocks.takedown.mockResolvedValue({ result: true, data: { id: 1, visibility: 'private' } })
  })

  it('掛載時自動載入公開筆記清單', async () => {
    const { unmount } = mountAdminNotePublic()
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('下架前二次確認，取消則不打 API', async () => {
    mocks.confirm.mockRejectedValueOnce('cancel')
    const { state } = mountAdminNotePublic()
    await flushPromises()

    await state.takeDownNote(1)

    expect(mocks.takedown).not.toHaveBeenCalled()
  })

  it('確認後下架成功會刷新列表', async () => {
    const { state, unmount } = mountAdminNotePublic()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.takeDownNote(1)

    expect(mocks.takedown).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('已下架，該筆記不再公開')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('下架 result false 時顯示失敗且不刷新', async () => {
    mocks.takedown.mockResolvedValueOnce({ result: false, message: '此筆記目前非公開狀態' })
    const { state, unmount } = mountAdminNotePublic()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.takeDownNote(1)

    expect(mocks.error).toHaveBeenCalledWith('此筆記目前非公開狀態')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('下架進行中阻擋第二個操作', async () => {
    const deferred = createDeferred<{ result: boolean; data: { id: number; visibility: string } }>()
    mocks.takedown.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountAdminNotePublic()
    await flushPromises()

    const first = state.takeDownNote(1)
    await flushPromises()
    await state.takeDownNote(2)

    expect(state.isTakingDown.value).toBe(true)
    expect(state.takingDownNoteId.value).toBe(1)
    expect(mocks.takedown).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前有下架操作進行中，請稍後再試')

    deferred.resolve({ result: true, data: { id: 1, visibility: 'private' } })
    await first
    expect(state.isTakingDown.value).toBe(false)
    expect(state.takingDownNoteId.value).toBeNull()
    unmount()
  })

  it('下架 API 拋出例外時顯示錯誤 toast', async () => {
    const error = new Error('network error')
    mocks.takedown.mockRejectedValueOnce(error)
    const { state, unmount } = mountAdminNotePublic()
    await flushPromises()

    await state.takeDownNote(1)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '下架失敗')
    unmount()
  })
})
