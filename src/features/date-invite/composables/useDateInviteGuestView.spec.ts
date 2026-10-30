import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { GuestResponseSubmitData, GuestRsvpData, GuestViewData } from '../types'
import { useDateInviteGuestView, type UseDateInviteGuestViewReturn } from './useDateInviteGuestView'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  getView: vi.fn(),
  rsvp: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  submitResponse: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  dateInviteGuestAPI: {
    getView: mocks.getView,
    rsvp: mocks.rsvp,
    submitResponse: mocks.submitResponse,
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

function createGuestViewData(overrides: Partial<GuestViewData> = {}): GuestViewData {
  return {
    view: 'form',
    title: '週末約會',
    style: 'normal',
    style_extra: null,
    available_start_at: '2026-10-10T00:00:00Z',
    available_end_at: '2026-10-12T23:59:59Z',
    locations: [],
    selected_location_id: null,
    selected_time_slots: [],
    message: null,
    finalized_location: null,
    finalized_date: null,
    finalized_period: null,
    ...overrides,
  }
}

function mountGuestView(token: string | null = 'token-abc'): {
  state: UseDateInviteGuestViewReturn
  unmount: () => void
} {
  let captured: UseDateInviteGuestViewReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDateInviteGuestView(token)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useDateInviteGuestView did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useDateInviteGuestView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getView.mockResolvedValue({ result: true, data: createGuestViewData() })
  })

  describe.each([
    { code: 'RES_NOT_FOUND', status: 404, reason: null, notFound: true },
    { code: 'AUTH_FAILED', status: 401, reason: 'host_disabled', notFound: false },
    { code: 'MODULE_UNAVAILABLE', status: 503, reason: 'maintenance', notFound: false },
  ] as const)('訪客存取錯誤 $status $code', ({ code, status, reason, notFound }) => {
    it.each([false, true])('初次載入顯示對應狀態，不重複提示（handled=%s）', async (handled) => {
      mocks.getView.mockRejectedValueOnce(new AppError({ message: code, code, status, handled }))
      const { state, unmount } = mountGuestView()
      await flushPromises()

      expect(state.notFound.value).toBe(notFound)
      expect(state.unavailableReason.value).toBe(reason)
      expect(state.viewData.value).toBeNull()
      expect(state.loadFailed.value).toBe(false)
      expect(state.isLoading.value).toBe(false)
      expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
      expect(mocks.error).not.toHaveBeenCalled()
      unmount()
    })

    describe.each(['submitResponse', 'submitRsvp'] as const)('%s', (action) => {
      it.each([false, true])('操作時清除舊邀請並顯示對應狀態（handled=%s）', async (handled) => {
        const { state, unmount } = mountGuestView()
        await flushPromises()
        expect(state.viewData.value).not.toBeNull()
        const apiMock = action === 'submitResponse' ? mocks.submitResponse : mocks.rsvp
        apiMock.mockRejectedValueOnce(new AppError({ message: code, code, status, handled }))

        expect(await state[action]({ attending: false })).toBe(false)

        expect(state.notFound.value).toBe(notFound)
        expect(state.unavailableReason.value).toBe(reason)
        expect(state.viewData.value).toBeNull()
        expect(state.loadFailed.value).toBe(false)
        expect(state.isSubmitting.value).toBe(false)
        expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
        expect(mocks.error).not.toHaveBeenCalled()
        expect(mocks.success).not.toHaveBeenCalled()
        unmount()
      })
    })

    it('重新載入成功後清除存取錯誤狀態並恢復邀請內容', async () => {
      mocks.getView.mockRejectedValueOnce(
        new AppError({ message: code, code, status, handled: false }),
      )
      const { state, unmount } = mountGuestView()
      await flushPromises()

      await state.fetchView()

      expect(state.notFound.value).toBe(false)
      expect(state.unavailableReason.value).toBeNull()
      expect(state.loadFailed.value).toBe(false)
      expect(state.viewData.value).toEqual(createGuestViewData())
      unmount()
    })
  })

  describe('submitAttend（欄位驗證回饋歸 composable，不在 View）', () => {
    it('未選地點或沒有時段：提示錯誤，不呼叫 API，回傳 false', async () => {
      const { state, unmount } = mountGuestView('token-abc')
      await flushPromises()

      expect(
        await state.submitAttend({
          locationId: null,
          timeSlots: [{ date: '2026-10-11', period: 'evening' }],
          message: null,
        }),
      ).toBe(false)
      expect(await state.submitAttend({ locationId: 5, timeSlots: [], message: null })).toBe(false)

      expect(mocks.error).toHaveBeenCalledWith('請選擇地點與至少一個時段')
      expect(mocks.submitResponse).not.toHaveBeenCalled()
      unmount()
    })

    it('選齊後以出席 payload 送出', async () => {
      mocks.submitResponse.mockResolvedValue({ result: true, data: createGuestViewData() })
      const { state, unmount } = mountGuestView('token-abc')
      await flushPromises()
      const slots = [{ date: '2026-10-11', period: 'evening' as const }]

      await state.submitAttend({ locationId: 5, timeSlots: slots, message: '好' })

      expect(mocks.submitResponse).toHaveBeenCalledWith('token-abc', {
        attending: true,
        selected_location_id: 5,
        selected_time_slots: slots,
        message: '好',
      })
      unmount()
    })
  })

  describe('fetchView（掛載時自動觸發）', () => {
    it('成功：以 token 取得訪客視圖', async () => {
      const { state, unmount } = mountGuestView('token-abc')
      await flushPromises()

      expect(mocks.getView).toHaveBeenCalledWith('token-abc')
      expect(state.viewData.value).toEqual(createGuestViewData())
      expect(state.isLoading.value).toBe(false)
      expect(state.notFound.value).toBe(false)
      unmount()
    })

    it('沒有 token（連結缺少 #tk=）：直接視為連結無效，不呼叫 API', async () => {
      const { state, unmount } = mountGuestView(null)
      await flushPromises()

      expect(mocks.getView).not.toHaveBeenCalled()
      expect(state.notFound.value).toBe(true)
      expect(await state.submitResponse({ attending: true, selected_location_id: 1 })).toBe(false)
      expect(await state.submitRsvp({ attending: true })).toBe(false)
      expect(mocks.submitResponse).not.toHaveBeenCalled()
      expect(mocks.rsvp).not.toHaveBeenCalled()
      unmount()
    })

    it('回應 result:false 時不寫入 viewData', async () => {
      mocks.getView.mockResolvedValue({ result: false, message: '找不到' })
      const { state, unmount } = mountGuestView()
      await flushPromises()

      expect(state.viewData.value).toBeNull()
      unmount()
    })

    it('非 404 的載入失敗標記 loadFailed（連結有效但暫時載入不到，頁面顯示重試）；404 與成功不標記', async () => {
      mocks.getView.mockRejectedValueOnce(new Error('network down'))
      const { state, unmount } = mountGuestView()
      await flushPromises()
      expect(state.loadFailed.value).toBe(true)
      expect(state.notFound.value).toBe(false)

      mocks.getView.mockResolvedValueOnce({ result: true, data: createGuestViewData() })
      await state.fetchView()
      expect(state.loadFailed.value).toBe(false)

      mocks.getView.mockRejectedValueOnce(
        new AppError({ message: '找不到', code: 'RES_NOT_FOUND', status: 404, handled: true }),
      )
      await state.fetchView()
      expect(state.loadFailed.value).toBe(false)
      expect(state.notFound.value).toBe(true)
      unmount()
    })

    it('拋出 RES_NOT_FOUND 的 AppError：設定 notFound，不跳一般錯誤提示', async () => {
      mocks.getView.mockRejectedValue(
        new AppError({ message: '找不到', code: 'RES_NOT_FOUND', status: 404, handled: true }),
      )
      const { state, unmount } = mountGuestView()
      await flushPromises()

      expect(state.notFound.value).toBe(true)
      expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
      expect(state.isLoading.value).toBe(false)
      unmount()
    })

    it('拋出其他錯誤：顯示一般錯誤提示，不設定 notFound', async () => {
      mocks.getView.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountGuestView()
      await flushPromises()

      expect(state.notFound.value).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
        expect.any(Error),
        '載入邀請內容失敗',
      )
      unmount()
    })
  })

  describe('submitResponse', () => {
    const payload: GuestResponseSubmitData = { attending: true, selected_location_id: 1 }

    it('成功：更新 viewData、提示已送出、回傳 true', async () => {
      const updated = createGuestViewData({ view: 'finalized_rsvp' })
      mocks.submitResponse.mockResolvedValue({ result: true, data: updated })
      const { state, unmount } = mountGuestView('token-abc')
      await flushPromises()

      const ok = await state.submitResponse(payload)

      expect(ok).toBe(true)
      expect(mocks.submitResponse).toHaveBeenCalledWith('token-abc', payload)
      expect(state.viewData.value).toEqual(updated)
      expect(mocks.success).toHaveBeenCalledWith('已送出')
      expect(state.isSubmitting.value).toBe(false)
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 false', async () => {
      mocks.submitResponse.mockResolvedValue({ result: false, message: '已截止' })
      const { state, unmount } = mountGuestView()
      await flushPromises()

      const ok = await state.submitResponse(payload)

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('已截止')
      unmount()
    })

    it('拋出例外：回傳 false 且不會卡在 submitting 狀態', async () => {
      mocks.submitResponse.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountGuestView()
      await flushPromises()

      const ok = await state.submitResponse(payload)

      expect(ok).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '送出失敗')
      expect(state.isSubmitting.value).toBe(false)
      unmount()
    })

    it('submitting 中重複呼叫直接回傳 false，不再次呼叫 API', async () => {
      const { state, unmount } = mountGuestView()
      await flushPromises()
      state.isSubmitting.value = true

      const ok = await state.submitResponse(payload)

      expect(ok).toBe(false)
      expect(mocks.submitResponse).not.toHaveBeenCalled()
      unmount()
    })
  })

  describe('submitRsvp', () => {
    it('attending:true 成功：提示已確認出席', async () => {
      const updated = createGuestViewData({ view: 'finalized_confirmed' })
      mocks.rsvp.mockResolvedValue({ result: true, data: updated })
      const { state, unmount } = mountGuestView('token-abc')
      await flushPromises()

      const payload: GuestRsvpData = { attending: true }
      const ok = await state.submitRsvp(payload)

      expect(ok).toBe(true)
      expect(mocks.rsvp).toHaveBeenCalledWith('token-abc', payload)
      expect(state.viewData.value).toEqual(updated)
      expect(mocks.success).toHaveBeenCalledWith('已確認出席')
      unmount()
    })

    it('attending:false 成功：提示已取消出席', async () => {
      mocks.rsvp.mockResolvedValue({
        result: true,
        data: createGuestViewData({ view: 'withdrawn' }),
      })
      const { state, unmount } = mountGuestView()
      await flushPromises()

      const ok = await state.submitRsvp({ attending: false })

      expect(ok).toBe(true)
      expect(mocks.success).toHaveBeenCalledWith('已取消出席')
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 false', async () => {
      mocks.rsvp.mockResolvedValue({ result: false, message: '已結束' })
      const { state, unmount } = mountGuestView()
      await flushPromises()

      const ok = await state.submitRsvp({ attending: true })

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('已結束')
      unmount()
    })

    it('拋出例外：回傳 false 且不會卡在 submitting 狀態', async () => {
      mocks.rsvp.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountGuestView()
      await flushPromises()

      const ok = await state.submitRsvp({ attending: true })

      expect(ok).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '送出失敗')
      expect(state.isSubmitting.value).toBe(false)
      unmount()
    })

    it('submitting 中重複呼叫直接回傳 false，不再次呼叫 API', async () => {
      const { state, unmount } = mountGuestView()
      await flushPromises()
      state.isSubmitting.value = true

      const ok = await state.submitRsvp({ attending: true })

      expect(ok).toBe(false)
      expect(mocks.rsvp).not.toHaveBeenCalled()
      unmount()
    })
  })
})
