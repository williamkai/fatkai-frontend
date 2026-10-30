import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  CreateGuestData,
  CreateInviteData,
  CreateLocationData,
  FinalizeData,
  GuestResponseSubmitData,
  GuestRsvpData,
  UpdateInviteData,
  UpdateInviteLocationsData,
  UpdateLocationData,
} from '../types'
import { dateInviteAPI, dateInviteGuestAPI, dateLocationAPI } from './index'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    delete: mocks.delete,
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('dateLocationAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送分頁參數', () => {
    const params = { page: 2, per_page: 20 }
    dateLocationAPI.list(params)
    expect(mocks.get).toHaveBeenCalledWith('/v1/date-invites/locations/', { params })
  })

  it('create 傳送地點 payload', () => {
    const payload: CreateLocationData = { name: '公園', address: '某路 1 號' }
    dateLocationAPI.create(payload)
    expect(mocks.post).toHaveBeenCalledWith('/v1/date-invites/locations/', payload)
  })

  it('update 傳送指定地點 endpoint 與 payload', () => {
    const payload: UpdateLocationData = { name: '海邊' }
    dateLocationAPI.update(3, payload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/date-invites/locations/3', payload)
  })

  it('delete 呼叫指定地點 endpoint，僅讓 409 交由 composable 處理', () => {
    dateLocationAPI.delete(3)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/date-invites/locations/3', {
      validateStatus: expect.any(Function),
    })
    const config = mocks.delete.mock.calls[0]?.[1] as {
      validateStatus: (status: number) => boolean
    }
    expect(config.validateStatus(200)).toBe(true)
    expect(config.validateStatus(204)).toBe(true)
    expect(config.validateStatus(409)).toBe(true)
    for (const status of [300, 400, 401, 403, 404, 422, 500]) {
      expect(config.validateStatus(status)).toBe(false)
    }
  })
})

describe('dateInviteAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送分頁參數', () => {
    const params = { page: 1, per_page: 20 }
    dateInviteAPI.list(params)
    expect(mocks.get).toHaveBeenCalledWith('/v1/date-invites/', { params })
  })

  it('create 傳送邀請 payload', () => {
    const payload: CreateInviteData = {
      title: '週末約會',
      available_start_at: '2026-10-10T00:00:00Z',
      available_end_at: '2026-10-12T23:59:59Z',
      expires_at: '2026-10-09T23:59:59Z',
      locations: [{ location_id: 1 }],
    }
    dateInviteAPI.create(payload)
    expect(mocks.post).toHaveBeenCalledWith('/v1/date-invites/', payload)
  })

  it('getById 呼叫指定邀請 endpoint', () => {
    dateInviteAPI.getById(7)
    expect(mocks.get).toHaveBeenCalledWith('/v1/date-invites/7')
  })

  it('update 傳送指定邀請 endpoint 與 payload', () => {
    const payload: UpdateInviteData = { title: '改期約會' }
    dateInviteAPI.update(7, payload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/date-invites/7', payload)
  })

  it('delete 呼叫指定邀請 endpoint', () => {
    dateInviteAPI.delete(7)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/date-invites/7')
  })

  it('addGuest 傳送賓客 payload 到指定邀請', () => {
    const payload: CreateGuestData = { guest_label: '小明' }
    dateInviteAPI.addGuest(7, payload)
    expect(mocks.post).toHaveBeenCalledWith('/v1/date-invites/7/guests', payload)
  })

  it('removeGuest 呼叫指定賓客 endpoint', () => {
    dateInviteAPI.removeGuest(7, 2)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/date-invites/7/guests/2')
  })

  it('finalize 傳送確定行程 payload', () => {
    const payload: FinalizeData = {
      location_id: 5,
      finalized_date: '2026-10-11',
      finalized_period: 'evening',
    }
    dateInviteAPI.finalize(7, payload)
    expect(mocks.post).toHaveBeenCalledWith('/v1/date-invites/7/finalize', payload)
  })

  it('updateLocations 傳送批次候選地點 endpoint 與 payload', () => {
    const payload: UpdateInviteLocationsData = {
      locations: [{ invite_location_id: 12, custom_message: '記得先訂位' }],
      order: [12, 13],
    }
    dateInviteAPI.updateLocations(7, payload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/date-invites/7/locations', payload)
  })
})

describe('dateInviteGuestAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const guestHeaders = { headers: { 'X-Guest-Token': 'token-abc' } }

  it('getView 以 X-Guest-Token header 取得訪客視圖', () => {
    dateInviteGuestAPI.getView('token-abc')
    expect(mocks.get).toHaveBeenCalledWith('/v1/date-invites/guest/view', guestHeaders)
  })

  it('submitResponse 以 X-Guest-Token header 送出訪客回覆', () => {
    const payload: GuestResponseSubmitData = { attending: true, selected_location_id: 5 }
    dateInviteGuestAPI.submitResponse('token-abc', payload)
    expect(mocks.post).toHaveBeenCalledWith(
      '/v1/date-invites/guest/response',
      payload,
      guestHeaders,
    )
  })

  it('rsvp 以 X-Guest-Token header 送出 RSVP', () => {
    const payload: GuestRsvpData = { attending: true }
    dateInviteGuestAPI.rsvp('token-abc', payload)
    expect(mocks.post).toHaveBeenCalledWith('/v1/date-invites/guest/rsvp', payload, guestHeaders)
  })
})
