import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminNoteListItem, createAdminNoteReviewDetail } from '../test/fixtures'
import { useAdminNoteReview, type UseAdminNoteReviewReturn } from './useAdminNoteReview'

const mocks = vi.hoisted(() => ({
  approve: vi.fn(),
  changePage: vi.fn(),
  confirm: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  getPending: vi.fn(),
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
    getPending: mocks.getPending,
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

  describe('查看全文（L-050）', () => {
    it('openDetail 取得待審筆記全文並開啟對話框', async () => {
      const detail = createAdminNoteReviewDetail({ id: 7, content: '# 全文' })
      mocks.getPending.mockResolvedValueOnce({ result: true, data: detail })
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()

      await state.openDetail(7)

      expect(mocks.getPending).toHaveBeenCalledWith(7)
      expect(state.detail.value).toEqual(detail)
      expect(state.isDetailVisible.value).toBe(true)
      expect(state.isLoadingDetail.value).toBe(false)
      unmount()
    })

    it('result false 時顯示後端訊息，不開啟對話框', async () => {
      mocks.getPending.mockResolvedValueOnce({ result: false, message: '筆記不在審核中' })
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()

      await state.openDetail(7)

      expect(mocks.error).toHaveBeenCalledWith('筆記不在審核中')
      expect(state.isDetailVisible.value).toBe(false)
      expect(state.detail.value).toBeNull()
      unmount()
    })

    it('API 拋錯時走共用錯誤提示，不開啟對話框', async () => {
      const error = new Error('boom')
      mocks.getPending.mockRejectedValueOnce(error)
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()

      await state.openDetail(7)

      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入筆記全文失敗')
      expect(state.isDetailVisible.value).toBe(false)
      unmount()
    })

    it('連續開啟兩篇：較早的回應較晚到達時不會覆蓋最新一篇', async () => {
      const older = createDeferred<unknown>()
      const newer = createDeferred<unknown>()
      mocks.getPending.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()

      const first = state.openDetail(1)
      const second = state.openDetail(2)
      newer.resolve({ result: true, data: createAdminNoteReviewDetail({ id: 2 }) })
      await second
      older.resolve({ result: true, data: createAdminNoteReviewDetail({ id: 1 }) })
      await first

      expect(state.detail.value?.id).toBe(2)
      unmount()
    })

    it('closeDetail 關閉並清空內容', async () => {
      mocks.getPending.mockResolvedValueOnce({
        result: true,
        data: createAdminNoteReviewDetail({ id: 7 }),
      })
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()
      await state.openDetail(7)

      state.closeDetail()

      expect(state.isDetailVisible.value).toBe(false)
      expect(state.detail.value).toBeNull()
      unmount()
    })

    it('在全文對話框中核准成功後自動關閉對話框，並回傳是否成功', async () => {
      mocks.getPending.mockResolvedValueOnce({
        result: true,
        data: createAdminNoteReviewDetail({ id: 1 }),
      })
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()
      await state.openDetail(1)

      const ok = await state.approveNote(1)

      expect(ok).toBe(true)
      expect(state.isDetailVisible.value).toBe(false)
      unmount()
    })

    it('核准失敗時保留對話框並回傳 false；駁回取消回傳 false', async () => {
      mocks.getPending.mockResolvedValueOnce({
        result: true,
        data: createAdminNoteReviewDetail({ id: 1 }),
      })
      mocks.approve.mockResolvedValueOnce({ result: false, message: '失敗' })
      const { state, unmount } = mountAdminNoteReview()
      await flushPromises()
      await state.openDetail(1)

      expect(await state.approveNote(1)).toBe(false)
      expect(state.isDetailVisible.value).toBe(true)

      mocks.confirm.mockRejectedValueOnce('cancel')
      expect(await state.rejectNote(1)).toBe(false)
      expect(state.isDetailVisible.value).toBe(true)
      unmount()
    })
  })
})
