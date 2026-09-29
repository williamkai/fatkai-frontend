import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateInviteData, Invite, Location } from '../types'
import { useDateInviteEditor, type UseDateInviteEditorReturn } from './useDateInviteEditor'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  dateInviteAPI: {
    create: mocks.create,
  },
  dateLocationAPI: {
    list: mocks.list,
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

function createInvite(overrides: Partial<Invite> = {}): Invite {
  return {
    id: 9,
    title: '週末約會',
    status: 'open',
    available_start_at: '2026-10-10T00:00:00Z',
    available_end_at: '2026-10-12T23:59:59Z',
    expires_at: '2026-10-09T23:59:59Z',
    finalized_date: null,
    finalized_period: null,
    style: 'normal',
    style_extra: null,
    locations: [],
    guests: [],
    created_at: '2026-09-01T00:00:00Z',
    updated_at: '2026-09-01T00:00:00Z',
    ...overrides,
  }
}

function mountEditor(): { state: UseDateInviteEditorReturn; unmount: () => void } {
  let captured: UseDateInviteEditorReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDateInviteEditor()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useDateInviteEditor did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useDateInviteEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: { items: [createLocation()], total: 1 } })
  })

  it('掛載時自動抓一次地點選項', async () => {
    const { state, unmount } = mountEditor()
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 100 })
    expect(state.locationOptions.value).toEqual([createLocation()])
    expect(state.isLoadingOptions.value).toBe(false)
    unmount()
  })

  it('fetchLocationOptions 失敗（result:false）：不寫入 locationOptions', async () => {
    mocks.list.mockResolvedValue({ result: false, message: '取得失敗' })
    const { state, unmount } = mountEditor()
    await flushPromises()

    expect(state.locationOptions.value).toEqual([])
    unmount()
  })

  it('fetchLocationOptions 拋出例外：顯示錯誤提示且不會卡在 loading 狀態', async () => {
    mocks.list.mockRejectedValue(new Error('network down'))
    const { state, unmount } = mountEditor()
    await flushPromises()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.any(Error),
      '載入地點庫失敗',
    )
    expect(state.isLoadingOptions.value).toBe(false)
    unmount()
  })

  describe('createInvite', () => {
    const payload: CreateInviteData = {
      title: '週末約會',
      available_start_at: '2026-10-10T00:00:00Z',
      available_end_at: '2026-10-12T23:59:59Z',
      expires_at: '2026-10-09T23:59:59Z',
      locations: [{ location_id: 1 }],
    }

    it('無時區的時間與倒置區間不送到 API', async () => {
      const { state, unmount } = mountEditor()
      await flushPromises()

      expect(
        await state.createInvite({ ...payload, available_start_at: '2026-10-10T00:00:00' }),
      ).toBeNull()
      expect(mocks.error).toHaveBeenCalledWith('可赴約時間必須包含時區')
      expect(
        await state.createInvite({ ...payload, available_end_at: '2026-10-09T23:59:59Z' }),
      ).toBeNull()
      expect(mocks.error).toHaveBeenCalledWith('可赴約結束時間必須晚於開始時間')
      expect(await state.createInvite({ ...payload, expires_at: '2026-10-09T23:59:59' })).toBeNull()
      expect(mocks.error).toHaveBeenCalledWith('邀請連結期限必須包含時區')
      expect(mocks.create).not.toHaveBeenCalled()
      unmount()
    })

    it('成功：提示成功並回傳新邀請', async () => {
      mocks.create.mockResolvedValue({ result: true, data: createInvite() })
      const { state, unmount } = mountEditor()
      await flushPromises()

      const result = await state.createInvite(payload)

      expect(result).toEqual(createInvite())
      expect(mocks.create).toHaveBeenCalledWith(payload)
      expect(mocks.success).toHaveBeenCalledWith('建立成功')
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('L-031：沒有任何候選地點時提示錯誤，不呼叫 API（驗證回饋歸 composable）', async () => {
      const { state, unmount } = mountEditor()
      await flushPromises()

      expect(await state.createInvite({ ...payload, locations: [] })).toBeNull()

      expect(mocks.error).toHaveBeenCalledWith('請至少勾選一個候選地點')
      expect(mocks.create).not.toHaveBeenCalled()
      unmount()
    })

    it('L-031：可愛風格但對話步驟未完成（isCuteStepsValid=false）時提示錯誤，不呼叫 API', async () => {
      const { state, unmount } = mountEditor()
      await flushPromises()

      expect(
        await state.createInvite({ ...payload, style: 'cute' }, { isCuteStepsValid: false }),
      ).toBeNull()

      expect(mocks.error).toHaveBeenCalledWith('請完成可愛風格的對話步驟設定')
      expect(mocks.create).not.toHaveBeenCalled()
      unmount()
    })

    it('M-008：locations 內重複的 location_id 送出前去重（保留第一筆），避免後端 422', async () => {
      mocks.create.mockResolvedValue({ result: true, data: createInvite() })
      const { state, unmount } = mountEditor()
      await flushPromises()

      await state.createInvite({
        ...payload,
        locations: [
          { location_id: 1, custom_message: '第一筆' },
          { location_id: 2 },
          { location_id: 1, custom_message: '重複' },
        ],
      })

      expect(mocks.create).toHaveBeenCalledWith({
        ...payload,
        locations: [{ location_id: 1, custom_message: '第一筆' }, { location_id: 2 }],
      })
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 null', async () => {
      mocks.create.mockResolvedValue({ result: false, message: '標題重複' })
      const { state, unmount } = mountEditor()
      await flushPromises()

      const result = await state.createInvite(payload)

      expect(result).toBeNull()
      expect(mocks.error).toHaveBeenCalledWith('標題重複')
      unmount()
    })

    it('拋出例外：回傳 null 且不會卡在 saving 狀態', async () => {
      mocks.create.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountEditor()
      await flushPromises()

      const result = await state.createInvite(payload)

      expect(result).toBeNull()
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '建立失敗')
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('saving 中重複呼叫直接回傳 null，不再次呼叫 API', async () => {
      const { state, unmount } = mountEditor()
      await flushPromises()
      state.isSaving.value = true

      const result = await state.createInvite(payload)

      expect(result).toBeNull()
      expect(mocks.create).not.toHaveBeenCalled()
      unmount()
    })
  })
})
