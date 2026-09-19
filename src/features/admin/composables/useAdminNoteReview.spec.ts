import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminNoteListItem } from '../test/fixtures'
import { useAdminNoteReview, type UseAdminNoteReviewReturn } from './useAdminNoteReview'

const mocks = vi.hoisted(() => ({
  approve: vi.fn(),
  changePage: vi.fn(),
  confirm: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  reject: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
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
    approve: mocks.approve,
    list: vi.fn(),
    reject: mocks.reject,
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

interface MountedAdminNoteReview {
  state: UseAdminNoteReviewReturn
  unmount: () => void
}

function mountAdminNoteReview(): MountedAdminNoteReview {
  mocks.useBaseList.mockReturnValue({
    changePage: mocks.changePage,
    fetchData: mocks.fetchData,
    isLoading: ref(false),
    list: ref([createAdminNoteListItem()]),
    queryParams: reactive({ page: 1, per_page: 20 }),
    total: ref(1),
  })
  let captured: UseAdminNoteReviewReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminNoteReview()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin note review composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminNoteReview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.confirm.mockResolvedValue('confirm')
    mocks.approve.mockResolvedValue({ result: true, data: { id: 1, visibility: 'public' } })
    mocks.reject.mockResolvedValue({ result: true, data: { id: 1, visibility: 'rejected' } })
  })

  it('掛載時自動載入待審清單', async () => {
    const { unmount } = mountAdminNoteReview()
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('核准成功後顯示訊息並刷新列表', async () => {
    const { state, unmount } = mountAdminNoteReview()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.approveNote(1)

    expect(mocks.approve).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('已核准公開')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('核准 result false 時顯示失敗且不刷新', async () => {
    mocks.approve.mockResolvedValueOnce({ result: false, message: '此筆記目前非審核中狀態' })
    const { state, unmount } = mountAdminNoteReview()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.approveNote(1)

    expect(mocks.error).toHaveBeenCalledWith('此筆記目前非審核中狀態')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('駁回前二次確認，取消則不打 API', async () => {
    mocks.confirm.mockRejectedValueOnce('cancel')
    const { state } = mountAdminNoteReview()
    await flushPromises()

    await state.rejectNote(1)

    expect(mocks.reject).not.toHaveBeenCalled()
  })

  it('確認後駁回成功會刷新列表', async () => {
    const { state, unmount } = mountAdminNoteReview()
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.rejectNote(1)

    expect(mocks.reject).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('已駁回申請')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('審核進行中阻擋第二個操作', async () => {
    const deferred = createDeferred<{ result: boolean; data: { id: number; visibility: string } }>()
    mocks.approve.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountAdminNoteReview()
    await flushPromises()

    const first = state.approveNote(1)
    await state.approveNote(2)

    expect(state.isReviewing.value).toBe(true)
    expect(state.reviewingNoteId.value).toBe(1)
    expect(mocks.approve).toHaveBeenCalledTimes(1)
    expect(mocks.warning).toHaveBeenCalledWith('目前有審核操作進行中，請稍後再試')

    deferred.resolve({ result: true, data: { id: 1, visibility: 'public' } })
    await first
    expect(state.isReviewing.value).toBe(false)
    expect(state.reviewingNoteId.value).toBeNull()
    unmount()
  })

  it('審核 API 拋出例外時顯示錯誤 toast', async () => {
    const error = new Error('network error')
    mocks.approve.mockRejectedValueOnce(error)
    const { state, unmount } = mountAdminNoteReview()
    await flushPromises()

    await state.approveNote(1)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '核准失敗')
    unmount()
  })
})
