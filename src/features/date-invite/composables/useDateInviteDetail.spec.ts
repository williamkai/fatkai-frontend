import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  CreateGuestData,
  FinalizeData,
  Invite,
  UpdateInviteData,
  UpdateInviteLocationsData,
} from '../types'
import { useDateInviteDetail, type UseDateInviteDetailReturn } from './useDateInviteDetail'

const mocks = vi.hoisted(() => ({
  addGuest: vi.fn(),
  confirmAndDelete: vi.fn(),
  error: vi.fn(),
  finalize: vi.fn(),
  getById: vi.fn(),
  removeGuest: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  updateLocations: vi.fn(),
}))

vi.mock('../api', () => ({
  dateInviteAPI: {
    addGuest: mocks.addGuest,
    finalize: mocks.finalize,
    getById: mocks.getById,
    removeGuest: mocks.removeGuest,
    update: mocks.update,
    updateLocations: mocks.updateLocations,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
}))

function createInvite(overrides: Partial<Invite> = {}): Invite {
  return {
    id: 7,
    title: '週末約會',
    status: 'open',
    available_start_at: '2026-10-10T00:00:00+08:00',
    available_end_at: '2026-10-12T23:59:59+08:00',
    expires_at: '2026-10-09T23:59:59+08:00',
    finalized_date: null,
    finalized_period: null,
    style: 'normal',
    style_extra: null,
    locations: [],
    guests: [],
    created_at: '2026-09-18T00:00:00Z',
    updated_at: '2026-09-18T00:00:00Z',
    ...overrides,
  }
}

function mountDetail(inviteId = 7): { state: UseDateInviteDetailReturn; unmount: () => void } {
  let captured: UseDateInviteDetailReturn | undefined
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDateInviteDetail(inviteId)
        return () => null
      },
    }),
  )
  if (!captured) throw new Error('useDateInviteDetail did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useDateInviteDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getById.mockResolvedValue({ result: true, data: createInvite() })
  })

  describe('fetchInvite（掛載時自動觸發）', () => {
    it('result:false 時不寫入 invite', async () => {
      mocks.getById.mockResolvedValue({ result: false, message: '找不到' })
      const { state, unmount } = mountDetail()
      await flushPromises()

      expect(state.invite.value).toBeNull()
      expect(state.isLoading.value).toBe(false)
      unmount()
    })

    it('拋出例外：顯示錯誤提示且不會卡在 loading 狀態', async () => {
      mocks.getById.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDetail()
      await flushPromises()

      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
        expect.any(Error),
        '載入任務失敗',
      )
      expect(state.isLoading.value).toBe(false)
      unmount()
    })

    it('L-024：載入失敗標記 loadFailed（頁面據此顯示重試入口）；重試成功後清除', async () => {
      mocks.getById.mockRejectedValueOnce(new Error('network down'))
      const { state, unmount } = mountDetail()
      await flushPromises()
      expect(state.loadFailed.value).toBe(true)

      mocks.getById.mockResolvedValueOnce({ result: true, data: createInvite() })
      await state.fetchInvite()

      expect(state.loadFailed.value).toBe(false)
      expect(state.invite.value).not.toBeNull()
      unmount()
    })
  })

  describe('updateInvite', () => {
    it('部分 PATCH 先與既有區間合併檢查，並拒絕無時區值', async () => {
      const { state, unmount } = mountDetail()
      await flushPromises()

      expect(await state.updateInvite({ available_start_at: '2026-10-13T00:00:00+08:00' })).toBe(
        false,
      )
      expect(mocks.error).toHaveBeenCalledWith('可赴約結束時間必須晚於開始時間')
      expect(await state.updateInvite({ available_end_at: '2026-10-10T00:00:00' })).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('可赴約時間必須包含時區')
      expect(await state.updateInvite({ expires_at: '2026-10-09T23:59:59' })).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('邀請連結期限必須包含時區')
      expect(mocks.update).not.toHaveBeenCalled()
      unmount()
    })

    it('以 PATCH 回應更新現有狀態，不再次 GET', async () => {
      mocks.update.mockResolvedValue({ result: true, data: createInvite({ title: '更新後約會' }) })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const payload: UpdateInviteData = {
        title: '更新後約會',
        available_start_at: '2099-01-10T00:00:00.000Z',
        available_end_at: '2099-01-12T23:59:59.000Z',
      }
      await expect(state.updateInvite(payload)).resolves.toBe(true)

      expect(mocks.getById).toHaveBeenCalledTimes(1)
      expect(mocks.update).toHaveBeenCalledOnce()
      expect(mocks.update).toHaveBeenCalledWith(7, payload)
      expect(state.invite.value?.title).toBe('更新後約會')
      expect(mocks.success).toHaveBeenCalledWith('變更已儲存')

      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 false', async () => {
      mocks.update.mockResolvedValue({ result: false, message: '標題重複' })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.updateInvite({ title: '重複標題' })

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('標題重複')
      unmount()
    })

    it('拋出例外：回傳 false 且不會卡在 saving 狀態', async () => {
      mocks.update.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.updateInvite({ title: '新標題' })

      expect(ok).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '更新失敗')
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('saving 中重複呼叫直接回傳 false，不再次呼叫 API', async () => {
      const { state, unmount } = mountDetail()
      await flushPromises()
      state.isSaving.value = true

      const ok = await state.updateInvite({ title: '新標題' })

      expect(ok).toBe(false)
      expect(mocks.update).not.toHaveBeenCalled()
      unmount()
    })
  })

  describe('updateInviteLocations', () => {
    const payload: UpdateInviteLocationsData = {
      locations: [{ invite_location_id: 12, custom_message: '記得先訂位' }],
    }

    it('以 PATCH 回應更新現有狀態，不再次 GET', async () => {
      mocks.updateLocations.mockResolvedValue({
        result: true,
        data: createInvite({
          locations: [
            {
              id: 12,
              location: {
                id: 3,
                name: '海邊咖啡',
                address: null,
                note: null,
                image_url: null,
                image_file_id: null,
                map_url: null,
              },
              custom_message: '記得先訂位',
              is_finalized: false,
              sort_order: 1,
            },
          ],
        }),
      })
      const { state, unmount } = mountDetail()
      await flushPromises()

      await expect(state.updateInviteLocations(payload)).resolves.toBe(true)

      expect(mocks.getById).toHaveBeenCalledTimes(1)
      expect(mocks.updateLocations).toHaveBeenCalledWith(7, payload)
      expect(state.invite.value?.locations[0]?.custom_message).toBe('記得先訂位')
      expect(mocks.success).toHaveBeenCalledWith('候選地點已更新')

      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 false', async () => {
      mocks.updateLocations.mockResolvedValue({ result: false, message: '此任務已定案' })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.updateInviteLocations(payload)

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('此任務已定案')
      unmount()
    })

    it('拋出例外：回傳 false 且不會卡在 saving 狀態', async () => {
      mocks.updateLocations.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.updateInviteLocations(payload)

      expect(ok).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
        expect.any(Error),
        '更新候選地點失敗',
      )
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('saving 中重複呼叫直接回傳 false，不再次呼叫 API', async () => {
      const { state, unmount } = mountDetail()
      await flushPromises()
      state.isSaving.value = true

      const ok = await state.updateInviteLocations(payload)

      expect(ok).toBe(false)
      expect(mocks.updateLocations).not.toHaveBeenCalled()
      unmount()
    })
  })

  describe('addGuest', () => {
    const payload: CreateGuestData = { guest_label: '小明' }

    it('成功：提示成功、重新整理邀請、回傳 true', async () => {
      mocks.addGuest.mockResolvedValue({ result: true, data: {} })
      const { state, unmount } = mountDetail()
      await flushPromises()
      mocks.getById.mockClear()

      const ok = await state.addGuest(payload)

      expect(ok).toBe(true)
      expect(mocks.addGuest).toHaveBeenCalledWith(7, payload)
      expect(mocks.success).toHaveBeenCalledWith('已新增受邀者')
      expect(mocks.getById).toHaveBeenCalledTimes(1)
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 false', async () => {
      mocks.addGuest.mockResolvedValue({ result: false, message: '人數已達上限' })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.addGuest(payload)

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('人數已達上限')
      unmount()
    })

    it('拋出例外：回傳 false 且不會卡在 saving 狀態', async () => {
      mocks.addGuest.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.addGuest(payload)

      expect(ok).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
        expect.any(Error),
        '新增受邀者失敗',
      )
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('saving 中重複呼叫直接回傳 false，不再次呼叫 API', async () => {
      const { state, unmount } = mountDetail()
      await flushPromises()
      state.isSaving.value = true

      const ok = await state.addGuest(payload)

      expect(ok).toBe(false)
      expect(mocks.addGuest).not.toHaveBeenCalled()
      unmount()
    })
  })

  describe('removeGuest', () => {
    beforeEach(() => {
      mocks.confirmAndDelete.mockImplementation(
        async (
          run: () => Promise<boolean | void>,
          options: { afterSuccess?: () => void | Promise<void> },
        ): Promise<boolean> => {
          const outcome = await run()
          if (outcome === false) return false
          await options.afterSuccess?.()
          return true
        },
      )
    })

    it('確認後呼叫 API 成功並重新整理邀請', async () => {
      mocks.removeGuest.mockResolvedValue({ result: true, data: true })
      const { state, unmount } = mountDetail()
      await flushPromises()
      mocks.getById.mockClear()

      const ok = await state.removeGuest(2)

      expect(ok).toBe(true)
      expect(mocks.removeGuest).toHaveBeenCalledWith(7, 2)
      await flushPromises()
      expect(mocks.getById).toHaveBeenCalledTimes(1)
      unmount()
    })

    it('API 回傳 result:false 時不算成功', async () => {
      mocks.removeGuest.mockResolvedValue({ result: false, data: false })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.removeGuest(2)

      expect(ok).toBe(false)
      unmount()
    })
  })

  describe('submitFinalize（L-031：欄位驗證回饋歸 composable，不在 View）', () => {
    it('未選齊地點／日期／時段：提示錯誤，不呼叫 API，回傳 false', async () => {
      const { state, unmount } = mountDetail()
      await flushPromises()

      expect(
        await state.submitFinalize({ locationId: null, date: '2026-10-11', period: 'evening' }),
      ).toBe(false)
      expect(await state.submitFinalize({ locationId: 5, date: null, period: 'evening' })).toBe(
        false,
      )
      expect(await state.submitFinalize({ locationId: 5, date: '2026-10-11', period: null })).toBe(
        false,
      )

      expect(mocks.error).toHaveBeenCalledWith('請選擇地點、日期與時段')
      expect(mocks.finalize).not.toHaveBeenCalled()
      unmount()
    })

    it('選齊後以 API payload 形狀呼叫定案', async () => {
      mocks.finalize.mockResolvedValue({
        result: true,
        data: createInvite({ status: 'finalized' }),
      })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.submitFinalize({
        locationId: 5,
        date: '2026-10-11',
        period: 'evening',
      })

      expect(ok).toBe(true)
      expect(mocks.finalize).toHaveBeenCalledWith(7, {
        location_id: 5,
        finalized_date: '2026-10-11',
        finalized_period: 'evening',
      })
      unmount()
    })
  })

  describe('copyGuestLink（L-031）', () => {
    const writeText = vi.fn()

    beforeEach(() => {
      writeText.mockReset()
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    })

    it('複製完整訪客連結（#tk=）並提示已複製', async () => {
      writeText.mockResolvedValue(undefined)
      const { state, unmount } = mountDetail()
      await flushPromises()

      await state.copyGuestLink('abc-token')

      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/date-invites/guest#tk=abc-token`,
      )
      expect(mocks.success).toHaveBeenCalledWith('連結已複製')
      unmount()
    })

    it('複製失敗時提示手動複製', async () => {
      writeText.mockRejectedValue(new Error('denied'))
      const { state, unmount } = mountDetail()
      await flushPromises()

      await state.copyGuestLink('abc-token')

      expect(mocks.error).toHaveBeenCalledWith('複製失敗，請手動複製')
      unmount()
    })
  })

  describe('finalizeInvite', () => {
    const payload: FinalizeData = {
      location_id: 5,
      finalized_date: '2026-10-11',
      finalized_period: 'evening',
    }

    it('成功：提示已定案、更新 invite、回傳 true', async () => {
      mocks.finalize.mockResolvedValue({
        result: true,
        data: createInvite({ status: 'finalized' }),
      })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.finalizeInvite(payload)

      expect(ok).toBe(true)
      expect(mocks.finalize).toHaveBeenCalledWith(7, payload)
      expect(mocks.success).toHaveBeenCalledWith('已定案')
      expect(state.invite.value?.status).toBe('finalized')
      unmount()
    })

    it('失敗（result:false）：提示錯誤訊息，回傳 false', async () => {
      mocks.finalize.mockResolvedValue({ result: false, message: '地點衝突' })
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.finalizeInvite(payload)

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('地點衝突')
      unmount()
    })

    it('拋出例外：回傳 false 且不會卡在 saving 狀態', async () => {
      mocks.finalize.mockRejectedValue(new Error('network down'))
      const { state, unmount } = mountDetail()
      await flushPromises()

      const ok = await state.finalizeInvite(payload)

      expect(ok).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(expect.any(Error), '定案失敗')
      expect(state.isSaving.value).toBe(false)
      unmount()
    })

    it('saving 中重複呼叫直接回傳 false，不再次呼叫 API', async () => {
      const { state, unmount } = mountDetail()
      await flushPromises()
      state.isSaving.value = true

      const ok = await state.finalizeInvite(payload)

      expect(ok).toBe(false)
      expect(mocks.finalize).not.toHaveBeenCalled()
      unmount()
    })
  })
})
