import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Invitation } from '../types'
import { useCoachInvitations, type UseCoachInvitationsReturn } from './useCoachInvitations'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  create: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  revoke: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  coachingInvitationAPI: { create: mocks.create, list: mocks.list, revoke: mocks.revoke },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success },
  ElMessageBox: { confirm: mocks.confirm },
}))

const invitation: Invitation = {
  id: 4,
  status: 'pending',
  consent_version: 1,
  expires_at: '2026-10-12T00:00:00Z',
  created_at: '2026-10-05T00:00:00Z',
  accepted_at: null,
  revoked_at: null,
  relationship_id: null,
}

function mountInvitations(): { state: UseCoachInvitationsReturn; unmount: () => void } {
  let captured: UseCoachInvitationsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useCoachInvitations()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCoachInvitations did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useCoachInvitations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: { items: [invitation], total: 1 } })
  })

  it('掛載時載入邀請列表', async () => {
    const { state, unmount } = mountInvitations()
    await flushPromises()
    expect(state.list.value).toEqual([invitation])
    unmount()
  })

  it('建立後組出 fragment 分享連結並重新載入列表', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: { ...invitation, token: 'secret-token-1234' },
    })
    const { state, unmount } = mountInvitations()
    await flushPromises()

    expect(await state.createInvitation()).toBe(true)
    expect(state.createdLink.value).toContain('/coaching/join#tk=secret-token-1234')
    expect(mocks.list).toHaveBeenCalledTimes(2)

    state.dismissLink()
    expect(state.createdLink.value).toBeNull()
    unmount()
  })

  it('撤銷需先確認；取消時不呼叫 API', async () => {
    mocks.confirm.mockRejectedValue('cancel')
    const { state, unmount } = mountInvitations()
    await flushPromises()

    expect(await state.revokeInvitation(invitation)).toBe(false)
    expect(mocks.revoke).not.toHaveBeenCalled()
    unmount()
  })

  it('確認後撤銷並重新載入列表', async () => {
    mocks.confirm.mockResolvedValue('confirm')
    mocks.revoke.mockResolvedValue({ result: true, data: { ...invitation, status: 'revoked' } })
    const { state, unmount } = mountInvitations()
    await flushPromises()

    expect(await state.revokeInvitation(invitation)).toBe(true)
    expect(mocks.revoke).toHaveBeenCalledWith(4)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    unmount()
  })
})
