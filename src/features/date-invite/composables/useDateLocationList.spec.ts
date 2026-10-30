import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { CreateLocationData, Location, UpdateLocationData } from '../types'
import { useDateLocationList, type UseDateLocationListReturn } from './useDateLocationList'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  confirm: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  dateLocationAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: mocks.list,
    update: mocks.update,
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
  ElMessageBox: { confirm: mocks.confirm },
}))

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: null,
    note: null,
    image_url: null,
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

function mountDateLocationList(): {
  state: UseDateLocationListReturn
  unmount: () => void
} {
  let captured: UseDateLocationListReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDateLocationList()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useDateLocationList did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useDateLocationList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
    mocks.confirm.mockResolvedValue('confirm')
  })

  it('掛載時自動抓一次地點清單', async () => {
    const { state, unmount } = mountDateLocationList()
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 20 })
    expect(state.isSaving.value).toBe(false)
    unmount()
  })

  describe('handleDelete', () => {
    it('409 時顯示引用邀請與移除指引，保留地點且不重複提示', async () => {
      const location = createLocation()
      mocks.list.mockResolvedValue({ result: true, data: { items: [location], total: 1 } })
      mocks.delete.mockResolvedValue({
        result: false,
        code: 'RES_CONFLICT',
        message: '地點仍被尚未定案的邀請使用',
        data: {
          invites: [
            { id: 10, title: '週末野餐' },
            { id: 11, title: '午後散步' },
          ],
        },
      })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()
      mocks.list.mockClear()

      expect(await state.handleDelete(1)).toBe(false)

      expect(mocks.delete).toHaveBeenCalledWith(1)
      expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(
        '此地點仍是進行中邀請的候選地點：週末野餐、午後散步。請先從這些邀請移除後再刪除',
      )
      expect(mocks.error).not.toHaveBeenCalled()
      expect(mocks.success).not.toHaveBeenCalled()
      expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
      expect(state.list.value).toEqual([location])
      expect(mocks.list).not.toHaveBeenCalled()
      unmount()
    })

    it('引用邀請超過三筆或標題太長時截短提示', async () => {
      mocks.delete.mockResolvedValue({
        result: false,
        code: 'RES_CONFLICT',
        data: {
          invites: [
            { id: 1, title: '長'.repeat(50) },
            { id: 2, title: '邀請二' },
            { id: 3, title: '邀請三' },
            { id: 4, title: '邀請四' },
            { id: 5, title: '邀請五' },
          ],
        },
      })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      expect(await state.handleDelete(1)).toBe(false)
      expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(
        `此地點仍是進行中邀請的候選地點：${'長'.repeat(40)}…、邀請二、邀請三（另有 2 個邀請）。請先從這些邀請移除後再刪除`,
      )
      unmount()
    })

    const invalidData = [
      undefined,
      null,
      {},
      { invites: null },
      { invites: [] },
      { invites: [null, { title: 1 }] },
    ]
    it.each(invalidData)('409 缺少有效邀請資料（%j）時仍提供移除指引', async (data: unknown) => {
      mocks.delete.mockResolvedValue({ result: false, code: 'RES_CONFLICT', data })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      expect(await state.handleDelete(1)).toBe(false)
      expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(
        '此地點仍是進行中邀請的候選地點。請先從這些邀請移除後再刪除',
      )
      unmount()
    })

    it('其他 API 錯誤維持原本錯誤處理', async () => {
      const error = new AppError({
        message: '找不到該地點',
        code: 'RES_NOT_FOUND',
        status: 404,
        handled: false,
      })
      mocks.delete.mockRejectedValue(error)
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      expect(await state.handleDelete(1)).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(error, '刪除失敗')
      expect(mocks.warning).not.toHaveBeenCalled()
      unmount()
    })

    it('非引用衝突的失敗回應保留後端訊息', async () => {
      mocks.delete.mockResolvedValue({
        result: false,
        code: 'OTHER_ERROR',
        message: '目前無法刪除',
      })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      expect(await state.handleDelete(1)).toBe(false)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith('目前無法刪除')
      expect(mocks.warning).not.toHaveBeenCalled()
      expect(mocks.success).not.toHaveBeenCalled()
      unmount()
    })

    it('其他例外仍可交由呼叫端的 onError 處理，保留自訂確認訊息', async () => {
      const error = new Error('刪除失敗')
      mocks.delete.mockRejectedValue(error)
      const onError = vi.fn()
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      expect(await state.handleDelete(1, '確定刪除公園？', onError)).toBe(false)
      expect(mocks.confirm).toHaveBeenCalledWith('確定刪除公園？', '警告', expect.any(Object))
      expect(onError).toHaveBeenCalledExactlyOnceWith(error)
      expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
      unmount()
    })

    it('刪除成功時沿用成功提示與分頁刷新，已定案邀請不在前端阻擋刪除', async () => {
      mocks.list.mockResolvedValue({ result: true, data: { items: [createLocation()], total: 1 } })
      mocks.delete.mockResolvedValue({ result: true, data: true })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()
      state.queryParams.page = 2
      mocks.list.mockClear()

      expect(await state.handleDelete(1)).toBe(true)
      expect(mocks.success).toHaveBeenCalledExactlyOnceWith('刪除成功')
      expect(mocks.warning).not.toHaveBeenCalled()
      expect(state.queryParams.page).toBe(1)
      expect(mocks.list).toHaveBeenCalledExactlyOnceWith({ page: 1, per_page: 20 })
      unmount()
    })

    it('取消確認時不呼叫刪除 API，也不顯示提示', async () => {
      mocks.confirm.mockRejectedValueOnce('cancel')
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      expect(await state.handleDelete(1)).toBe(false)
      expect(mocks.delete).not.toHaveBeenCalled()
      expect(mocks.warning).not.toHaveBeenCalled()
      expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
      unmount()
    })
  })

  describe('createLocation', () => {
    it('成功：提示成功、重新整理清單、回傳新地點', async () => {
      mocks.create.mockResolvedValue({ result: true, data: createLocation({ id: 2 }) })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()
      mocks.list.mockClear()

      const payload: CreateLocationData = { name: '海邊' }
      const result = await state.createLocation(payload)

      expect(result).toEqual(createLocation({ id: 2 }))
      expect(mocks.create).toHaveBeenCalledWith(payload)
      expect(mocks.success).toHaveBeenCalledWith('新增成功')
      expect(mocks.list).toHaveBeenCalledTimes(1)
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 null，不重新整理清單', async () => {
      mocks.create.mockResolvedValue({ result: false, message: '名稱重複' })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()
      mocks.list.mockClear()

      const result = await state.createLocation({ name: '海邊' })

      expect(result).toBeNull()
      expect(mocks.error).toHaveBeenCalledWith('名稱重複')
      expect(mocks.list).not.toHaveBeenCalled()
      unmount()
    })

    it('拋出例外：回傳 null 且不會卡在 saving 狀態', async () => {
      mocks.create.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      const result = await state.createLocation({ name: '海邊' })

      expect(result).toBeNull()
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '新增失敗')
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('saving 中重複呼叫直接回傳 null，不再次呼叫 API', async () => {
      const { state, unmount } = mountDateLocationList()
      await flushPromises()
      state.isSaving.value = true

      const result = await state.createLocation({ name: '海邊' })

      expect(result).toBeNull()
      expect(mocks.create).not.toHaveBeenCalled()
      unmount()
    })
  })

  describe('updateLocation', () => {
    it('成功：提示變更已儲存、重新整理清單、回傳更新後地點', async () => {
      mocks.update.mockResolvedValue({ result: true, data: createLocation({ name: '改名公園' }) })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()
      mocks.list.mockClear()

      const payload: UpdateLocationData = { name: '改名公園' }
      const result = await state.updateLocation(1, payload)

      expect(result).toEqual(createLocation({ name: '改名公園' }))
      expect(mocks.update).toHaveBeenCalledWith(1, payload)
      expect(mocks.success).toHaveBeenCalledWith('變更已儲存')
      expect(mocks.list).toHaveBeenCalledTimes(1)
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 null', async () => {
      mocks.update.mockResolvedValue({ result: false, message: '更新失敗原因' })
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      const result = await state.updateLocation(1, { name: '改名公園' })

      expect(result).toBeNull()
      expect(mocks.error).toHaveBeenCalledWith('更新失敗原因')
      unmount()
    })

    it('拋出例外：回傳 null 且不會卡在 saving 狀態', async () => {
      mocks.update.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDateLocationList()
      await flushPromises()

      const result = await state.updateLocation(1, { name: '改名公園' })

      expect(result).toBeNull()
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '更新失敗')
      expect(state.isSaving.value).toBe(false)
      unmount()
    })
  })
})
