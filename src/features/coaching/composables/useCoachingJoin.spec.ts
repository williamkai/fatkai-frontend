import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { InvitationPreview, RelationshipDetail } from '../types'
import { useCoachingJoin, type UseCoachingJoinReturn } from './useCoachingJoin'

const mocks = vi.hoisted(() => ({
  accept: vi.fn(),
  clearJoinToken: vi.fn(),
  error: vi.fn(),
  preview: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  coachingInvitationAPI: { accept: mocks.accept, preview: mocks.preview },
}))
vi.mock('@/core/utils/joinToken', () => ({ clearJoinToken: mocks.clearJoinToken }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error, success: mocks.success } }))

const previewData: InvitationPreview = {
  coach: { user_uuid: 'c-1', nickname: '阿凱教練' },
  expires_at: '2026-10-12T00:00:00Z',
  consent_version: 1,
  consent_items: ['教練可以查看你全部的訓練紀錄'],
}

const relationshipData: RelationshipDetail = {
  id: 5,
  my_role: 'trainee',
  counterpart: previewData.coach,
  consent_version: 1,
  created_at: '2026-10-05T00:00:00Z',
  ended_at: null,
  is_active: true,
  consent_items: previewData.consent_items,
}

function mountJoin(token: string | null = 'tok-abc'): {
  state: UseCoachingJoinReturn
  unmount: () => void
} {
  let captured: UseCoachingJoinReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useCoachingJoin(token)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCoachingJoin did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

const notFoundError = (): AppError =>
  new AppError({ message: '邀請連結無效', code: 'RES_NOT_FOUND', status: 404, handled: false })

const appError = (code: string, status: number): AppError =>
  new AppError({ message: code, code, status, handled: false })

describe('useCoachingJoin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.preview.mockResolvedValue({ result: true, data: previewData })
  })

  it('沒有 token 視同連結無效，不打 API', async () => {
    const { state, unmount } = mountJoin(null)
    await state.fetchPreview()
    expect(state.notFound.value).toBe(true)
    expect(mocks.preview).not.toHaveBeenCalled()
    unmount()
  })

  it('預覽成功後保存同意內容', async () => {
    const { state, unmount } = mountJoin()
    await state.fetchPreview()
    expect(mocks.preview).toHaveBeenCalledWith('tok-abc')
    expect(state.preview.value).toEqual(previewData)
    unmount()
  })

  it('預覽 404 視為連結無效並清掉暫存 token，不跳 toast', async () => {
    mocks.preview.mockRejectedValue(notFoundError())
    const { state, unmount } = mountJoin()
    await state.fetchPreview()
    expect(state.notFound.value).toBe(true)
    expect(state.loadFailed.value).toBe(false)
    expect(mocks.clearJoinToken).toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('預覽遇到暫時性錯誤：標示載入失敗（可重試），不當成連結無效', async () => {
    mocks.preview.mockRejectedValue(
      new AppError({ message: 'x', code: 'UNKNOWN', status: 500, handled: false }),
    )
    const { state, unmount } = mountJoin()
    await state.fetchPreview()
    expect(state.loadFailed.value).toBe(true)
    expect(state.notFound.value).toBe(false)
    expect(mocks.clearJoinToken).not.toHaveBeenCalled()
    unmount()
  })

  it('接受時帶預覽看到的同意版本，成功後清掉暫存 token', async () => {
    mocks.accept.mockResolvedValue({ result: true, data: relationshipData })
    const { state, unmount } = mountJoin()
    await state.fetchPreview()
    expect(await state.accept()).toBe(true)
    expect(mocks.accept).toHaveBeenCalledWith('tok-abc', 1)
    expect(state.accepted.value).toEqual(relationshipData)
    expect(mocks.clearJoinToken).toHaveBeenCalled()
    unmount()
  })

  it('尚未預覽成功就不能接受', async () => {
    const { state, unmount } = mountJoin()
    expect(await state.accept()).toBe(false)
    expect(mocks.accept).not.toHaveBeenCalled()
    unmount()
  })

  it('接受時邀請已失效（被他人搶先使用）：轉為連結無效', async () => {
    mocks.accept.mockRejectedValue(notFoundError())
    const { state, unmount } = mountJoin()
    await state.fetchPreview()
    await flushPromises()
    expect(await state.accept()).toBe(false)
    expect(state.notFound.value).toBe(true)
    expect(state.preview.value).toBeNull()
    expect(mocks.clearJoinToken).toHaveBeenCalled()
    unmount()
  })

  it('預覽回 BIZ_RULE_VIOLATION 代表是自己的邀請：專屬狀態、不顯示載入失敗也不彈錯誤', async () => {
    mocks.preview.mockRejectedValue(appError('BIZ_RULE_VIOLATION', 400))
    const { state, unmount } = mountJoin()

    await state.fetchPreview()

    expect(state.isOwnInvitation.value).toBe(true)
    expect(state.loadFailed.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.clearJoinToken).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('接受時回 RES_CONFLICT（同意版本已更新）會重新取得預覽並顯示新內容', async () => {
    const { state, unmount } = mountJoin()
    await state.fetchPreview()
    const updated = { ...previewData, consent_version: 2, consent_items: ['新的同意內容'] }
    mocks.accept.mockRejectedValue(appError('RES_CONFLICT', 409))
    mocks.preview.mockResolvedValue({ result: true, data: updated })

    const ok = await state.accept()

    expect(ok).toBe(false)
    expect(mocks.preview).toHaveBeenCalledTimes(2)
    expect(state.preview.value?.consent_version).toBe(2)
    unmount()
  })
})
