import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  coachingInvitationAPI,
  coachingRelationshipAPI,
  myTrainingAPI,
  traineeWorkoutLogAPI,
} from './index'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))

vi.mock('@/core/http/request', () => ({
  default: { get: mocks.get, post: mocks.post },
}))

describe('coaching API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('preview 的 token 走 body，不進 URL', () => {
    coachingInvitationAPI.preview('tok')
    expect(mocks.post).toHaveBeenCalledWith('/v1/coaching/invitations/preview', { token: 'tok' })
  })

  it('accept 帶預覽看到的同意版本', () => {
    coachingInvitationAPI.accept('tok', 2)
    expect(mocks.post).toHaveBeenCalledWith('/v1/coaching/invitations/accept', {
      token: 'tok',
      consent_version: 2,
    })
  })

  it('關係列表以 as 參數指定身分；解除用 POST end', () => {
    const params = { as: 'trainee' as const, state: 'active' as const, page: 1, per_page: 20 }
    coachingRelationshipAPI.list(params)
    expect(mocks.get).toHaveBeenCalledWith('/v1/coaching/relationships', { params })
    coachingRelationshipAPI.end(7)
    expect(mocks.post).toHaveBeenCalledWith('/v1/coaching/relationships/7/end')
  })

  it('my-training 與預填內容的查詢參數', () => {
    myTrainingAPI.get({ week_of: '2026-10-05' })
    expect(mocks.get).toHaveBeenCalledWith('/v1/coaching/my-training', {
      params: { week_of: '2026-10-05' },
    })
    myTrainingAPI.getDraft({ relationship_id: 3, date: '2026-10-05' })
    expect(mocks.get).toHaveBeenCalledWith('/v1/coaching/my-training/workout-draft', {
      params: { relationship_id: 3, date: '2026-10-05' },
    })
  })

  it('教練端：建立、列出、撤銷邀請', () => {
    coachingInvitationAPI.create()
    expect(mocks.post).toHaveBeenCalledWith('/v1/coaching/invitations')
    const params = { page: 1, per_page: 10 }
    coachingInvitationAPI.list(params)
    expect(mocks.get).toHaveBeenCalledWith('/v1/coaching/invitations', { params })
    coachingInvitationAPI.revoke(4)
    expect(mocks.post).toHaveBeenCalledWith('/v1/coaching/invitations/4/revoke')
  })

  it('教練讀學員紀錄：學員 id 只由關係決定，不在參數中', () => {
    const params = { page: 1, per_page: 10, keyword: '胸' }
    traineeWorkoutLogAPI.list(8, params)
    expect(mocks.get).toHaveBeenCalledWith('/v1/coaching/relationships/8/workout-logs', { params })
  })
})
