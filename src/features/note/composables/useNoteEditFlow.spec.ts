import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createNoteRead } from '../test/fixtures'
import type { NoteRead } from '../types'
import type { UseNoteReturn } from './useNote'
import { useNoteEditFlow, type UseNoteEditFlowReturn } from './useNoteEditFlow'

const mocks = vi.hoisted(() => ({
  back: vi.fn(),
  confirm: vi.fn(),
  onBeforeRouteLeave: vi.fn(),
  createNote: vi.fn(),
  getNote: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  route: {
    params: {} as Record<string, unknown>,
  },
  success: vi.fn(),
  updateNote: vi.fn(),
  useNote: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('./useNote', () => ({
  useNote: mocks.useNote,
}))

vi.mock('vue-router', () => ({
  onBeforeRouteLeave: mocks.onBeforeRouteLeave,
  useRoute: () => mocks.route,
  useRouter: () => ({
    back: mocks.back,
    push: mocks.push,
    replace: mocks.replace,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessageBox: { confirm: mocks.confirm },
  ElMessage: {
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

interface MountedNoteEditFlow {
  state: UseNoteEditFlowReturn
  unmount: () => void
}

function mountNoteEditFlow(): MountedNoteEditFlow {
  let captured: UseNoteEditFlowReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useNoteEditFlow()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Note edit flow was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useNoteEditFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.route.params = reactive({})
    window.history.replaceState({ back: '/note' }, '')
    const useNoteState: UseNoteReturn = {
      createNote: mocks.createNote,
      deleteNote: vi.fn(),
      getNote: mocks.getNote,
      isLoading: ref(false),
      isSaving: ref(false),
      updateNote: mocks.updateNote,
    }
    mocks.useNote.mockReturnValue(useNoteState)
    mocks.createNote.mockResolvedValue(createNoteRead({ id: 21 }))
    mocks.getNote.mockResolvedValue(createNoteRead())
    mocks.updateNote.mockResolvedValue(createNoteRead())
  })

  it('新增模式不讀 API，儲存時清理中英文逗號 tags 並導向 detail', async () => {
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()
    state.form.title = ' 新筆記 '
    state.form.content = ' 內容 '
    state.form.tags = '前端, 測試，  , Vue'
    state.form.visibility = 'public'

    await state.handleSave()

    expect(state.isEditMode.value).toBe(false)
    expect(mocks.getNote).not.toHaveBeenCalled()
    expect(mocks.createNote).toHaveBeenCalledWith({
      title: ' 新筆記 ',
      content: ' 內容 ',
      tags: ['前端', '測試', 'Vue'],
      visibility: 'public',
    })
    expect(mocks.push).toHaveBeenCalledWith({
      name: 'NoteDetail',
      params: { id: 21 },
    })
    unmount()
  })

  it('編輯模式載入 null tags 時使用空表單，儲存明確送出空陣列', async () => {
    mocks.route.params = reactive({ id: '9' })
    mocks.getNote.mockResolvedValueOnce(createNoteRead({ id: 9, tags: null }))
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()
    expect(state.form.tags).toBe('')
    await state.handleSave()
    expect(mocks.updateNote).toHaveBeenCalledWith(9, expect.objectContaining({ tags: [] }))
    unmount()
  })

  it('編輯模式載入既有資料並以同一 ID 更新', async () => {
    mocks.route.params = reactive({ id: '9' })
    mocks.getNote.mockResolvedValueOnce(
      createNoteRead({
        id: 9,
        title: '既有標題',
        content: '既有內容',
        tags: ['一', '二'],
        visibility: 'public',
      }),
    )
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()

    expect(state.isEditMode.value).toBe(true)
    expect(mocks.getNote).toHaveBeenCalledWith(9)
    expect(state.form).toEqual({
      title: '既有標題',
      content: '既有內容',
      tags: '一, 二',
      visibility: 'public',
    })

    state.form.title = '更新標題'
    await state.handleSave()

    expect(mocks.updateNote).toHaveBeenCalledWith(
      9,
      expect.objectContaining({
        title: '更新標題',
        visibility: 'public',
      }),
    )
    expect(mocks.push).toHaveBeenCalledWith({
      name: 'NoteDetail',
      params: { id: 9 },
    })
    unmount()
  })

  it.each(['pending', 'rejected'] as const)(
    '編輯 %s 狀態的筆記時，表單顯示為公開、原始狀態保留供畫面顯示',
    async (visibility) => {
      mocks.route.params = reactive({ id: '9' })
      mocks.getNote.mockResolvedValueOnce(createNoteRead({ id: 9, visibility }))
      const { state, unmount } = mountNoteEditFlow()
      await flushPromises()

      expect(state.form.visibility).toBe('public')
      expect(state.currentVisibilityState.value).toBe(visibility)
      unmount()
    },
  )

  it.each(['abc', '0', '-1', '1.5'])('無效編輯 ID %s 不打 API 並返回上一頁', async (id) => {
    mocks.route.params = reactive({ id })
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()

    expect(state.isEditMode.value).toBe(false)
    expect(mocks.getNote).not.toHaveBeenCalled()
    expect(mocks.back).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('新增模式 isReady 一開始即為 true（無需等待 API）', () => {
    const { state, unmount } = mountNoteEditFlow()

    expect(state.isReady.value).toBe(true)
    unmount()
  })

  it('標籤超過後端上限（20 個／單一 50 字）時前端先擋下，不送出 API', async () => {
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()
    state.form.title = '標題'
    state.form.content = '內容'

    state.form.tags = Array.from({ length: 21 }, (_, i) => `t${i}`).join(',')
    await state.handleSave()
    expect(mocks.warning).toHaveBeenCalledWith('標籤最多 20 個')

    state.form.tags = 'a'.repeat(51)
    await state.handleSave()
    expect(mocks.warning).toHaveBeenCalledWith('單一標籤最長 50 字')
    expect(mocks.createNote).not.toHaveBeenCalled()
    unmount()
  })

  it('編輯模式在資料載入前 isReady 為 false，載入完成後才變 true', async () => {
    mocks.route.params = reactive({ id: '9' })
    const deferred = createDeferred<NoteRead | null>()
    mocks.getNote.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()

    expect(state.isReady.value).toBe(false)

    deferred.resolve(createNoteRead({ id: 9 }))
    await flushPromises()

    expect(state.isReady.value).toBe(true)
    unmount()
  })

  it('既有筆記載入失敗時返回上一頁', async () => {
    mocks.route.params = reactive({ id: '9' })
    mocks.getNote.mockResolvedValueOnce(null)
    const { unmount } = mountNoteEditFlow()
    await flushPromises()

    expect(mocks.back).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('沒有上一頁（直接開網址）時，載入失敗與返回都改導向筆記列表', async () => {
    window.history.replaceState({}, '')
    mocks.route.params = reactive({ id: '9' })
    mocks.getNote.mockResolvedValueOnce(null)
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()

    expect(mocks.back).not.toHaveBeenCalled()
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'NoteList' })

    state.goBack()
    expect(mocks.back).not.toHaveBeenCalled()
    expect(mocks.replace).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('缺少標題／內容或圖片仍上傳時不送出 API', async () => {
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()

    await state.handleSave()
    expect(mocks.warning).toHaveBeenCalledWith('標題與內容為必填')

    state.form.title = '標題'
    state.form.content = '內容'
    state.setUploadPending(true)
    await state.handleSave()

    expect(state.isUploadPending.value).toBe(true)
    expect(mocks.warning).toHaveBeenCalledWith('圖片上傳中，完成後才能儲存筆記')
    expect(mocks.createNote).not.toHaveBeenCalled()
    unmount()
  })

  it('saving 或 upload pending 時禁止返回，狀態解除後才 back', () => {
    const { state, unmount } = mountNoteEditFlow()

    state.isSaving.value = true
    state.goBack()
    state.isSaving.value = false
    state.setUploadPending(true)
    state.goBack()
    expect(mocks.back).not.toHaveBeenCalled()

    state.setUploadPending(false)
    state.goBack()
    expect(mocks.back).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('儲存完成前 unmount 不執行延遲導向', async () => {
    const deferred = createDeferred<NoteRead | null>()
    mocks.createNote.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountNoteEditFlow()
    await flushPromises()
    state.form.title = '標題'
    state.form.content = '內容'

    const request = state.handleSave()
    unmount()
    deferred.resolve(createNoteRead({ id: 30 }))
    await request

    expect(mocks.push).not.toHaveBeenCalled()
  })
  it('未修改不確認，修改後取消離開並攔截重新整理，卸載解除監聽', async () => {
    const { state, unmount } = mountNoteEditFlow()
    const leave = mocks.onBeforeRouteLeave.mock.calls[0]![0] as () => Promise<boolean>
    expect(await leave()).toBe(true)
    expect(mocks.confirm).not.toHaveBeenCalled()
    state.form.content = '尚未儲存的全文'
    mocks.confirm.mockRejectedValueOnce('cancel')
    expect(await leave()).toBe(false)
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(await leave()).toBe(true)
    unmount()
    const after = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(after)
    expect(after.defaultPrevented).toBe(false)
  })

  it('儲存失敗保留離開確認，成功後不再提示', async () => {
    const { state, unmount } = mountNoteEditFlow()
    const leave = mocks.onBeforeRouteLeave.mock.calls[0]![0] as () => Promise<boolean>
    state.form.title = '標題'
    state.form.content = '全文'
    mocks.createNote.mockResolvedValueOnce(null)
    await state.handleSave()
    mocks.confirm.mockRejectedValueOnce('close')
    expect(await leave()).toBe(false)
    await state.handleSave()
    mocks.confirm.mockClear()
    expect(await leave()).toBe(true)
    expect(mocks.confirm).not.toHaveBeenCalled()
    unmount()
  })
})
