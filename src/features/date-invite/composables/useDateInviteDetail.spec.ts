import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Invite, UpdateInviteData } from '../types'
import { useDateInviteDetail, type UseDateInviteDetailReturn } from './useDateInviteDetail'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  getById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
}))

vi.mock('../api', () => ({
  dateInviteAPI: {
    addGuest: vi.fn(),
    finalize: vi.fn(),
    getById: mocks.getById,
    removeGuest: vi.fn(),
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

describe('useDateInviteDetail updateInvite', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getById.mockResolvedValue({ result: true, data: createInvite() })
    mocks.update.mockResolvedValue({ result: true, data: createInvite({ title: '更新後約會' }) })
  })

  it('以 PATCH 回應更新現有狀態，不再次 GET', async () => {
    let state: UseDateInviteDetailReturn | undefined
    const Harness = defineComponent({
      setup() {
        state = useDateInviteDetail(7)
        return () => null
      },
    })
    const wrapper = mount(Harness)
    await flushPromises()

    const payload: UpdateInviteData = {
      title: '更新後約會',
      available_start_at: '2099-01-10T00:00:00.000Z',
      available_end_at: '2099-01-12T23:59:59.000Z',
    }
    await expect(state?.updateInvite(payload)).resolves.toBe(true)

    expect(mocks.getById).toHaveBeenCalledTimes(1)
    expect(mocks.update).toHaveBeenCalledOnce()
    expect(mocks.update).toHaveBeenCalledWith(7, payload)
    expect(state?.invite.value?.title).toBe('更新後約會')
    expect(mocks.success).toHaveBeenCalledWith('變更已儲存')

    wrapper.unmount()
  })
})
