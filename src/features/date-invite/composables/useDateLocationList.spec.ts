import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateLocationData, Location, UpdateLocationData } from '../types'
import { useDateLocationList, type UseDateLocationListReturn } from './useDateLocationList'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
}))

vi.mock('../api', () => ({
  dateLocationAPI: {
    create: mocks.create,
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
  },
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
  })

  it('掛載時自動抓一次地點清單', async () => {
    const { state, unmount } = mountDateLocationList()
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 20 })
    expect(state.isSaving.value).toBe(false)
    unmount()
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
