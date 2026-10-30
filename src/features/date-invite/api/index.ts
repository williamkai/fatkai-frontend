import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateGuestData,
  CreateInviteData,
  CreateLocationData,
  FinalizeData,
  Guest,
  GuestResponseSubmitData,
  GuestRsvpData,
  GuestViewData,
  Invite,
  InviteListItem,
  InviteLocationInput,
  InviteQueryParams,
  Location,
  UpdateFinalizedLocationData,
  UpdateInviteData,
  UpdateInviteLocationsData,
  UpdateLocationData,
} from '../types'

export const dateLocationAPI = {
  list: (params?: InviteQueryParams) =>
    request.get<PaginatedData<Location>>('/v1/date-invites/locations/', { params }),
  create: (data: CreateLocationData) => request.post<Location>('/v1/date-invites/locations/', data),
  update: (id: number, data: UpdateLocationData) =>
    request.patch<Location>(`/v1/date-invites/locations/${id}`, data),
  delete: (id: number) =>
    request.delete<boolean>(`/v1/date-invites/locations/${id}`, {
      // 409 交由地點清單顯示引用邀請，避免全域先跳出通用錯誤訊息。
      validateStatus: (status: number): boolean =>
        (status >= 200 && status < 300) || status === 409,
    }),
}

export const dateInviteAPI = {
  list: (params?: InviteQueryParams) =>
    request.get<PaginatedData<InviteListItem>>('/v1/date-invites/', { params }),
  create: (data: CreateInviteData) => request.post<Invite>('/v1/date-invites/', data),
  getById: (id: number) => request.get<Invite>(`/v1/date-invites/${id}`),
  update: (id: number, data: UpdateInviteData) =>
    request.patch<Invite>(`/v1/date-invites/${id}`, data),
  delete: (id: number) => request.delete<boolean>(`/v1/date-invites/${id}`),
  addGuest: (inviteId: number, data: CreateGuestData) =>
    request.post<Guest>(`/v1/date-invites/${inviteId}/guests`, data),
  removeGuest: (inviteId: number, guestId: number) =>
    request.delete<boolean>(`/v1/date-invites/${inviteId}/guests/${guestId}`),
  finalize: (inviteId: number, data: FinalizeData) =>
    request.post<Invite>(`/v1/date-invites/${inviteId}/finalize`, data),
  // 批次改候選地點的 custom_message／顯示順序，一次打一支 API；換某一筆既有候選地點所綁定的
  // 地點庫項目本身不走這支，且僅在任務 status=open 時可呼叫，定案後後端會拒絕
  updateLocations: (inviteId: number, data: UpdateInviteLocationsData) =>
    request.patch<Invite>(`/v1/date-invites/${inviteId}/locations`, data),
  // 新增／移除候選地點，僅任務 status=open 時可呼叫；移除若該地點已被訪客選擇或會導致候選
  // 地點歸零，後端會回傳業務錯誤
  addLocation: (inviteId: number, data: InviteLocationInput) =>
    request.post<Invite>(`/v1/date-invites/${inviteId}/locations`, data),
  removeLocation: (inviteId: number, inviteLocationId: number) =>
    request.delete<Invite>(`/v1/date-invites/${inviteId}/locations/${inviteLocationId}`),
  // 僅 status=finalized 可呼叫：修正定案快照的圖片（外部連結失效時用），不動地點庫；回傳快照地點
  updateFinalizedLocation: (inviteId: number, data: UpdateFinalizedLocationData) =>
    request.patch<Location>(`/v1/date-invites/${inviteId}/finalized-location`, data),
}

// 訪客端：免登入，token 放在 X-Guest-Token header（不進 URL path，避免落入 access log）
function guestHeaders(token: string): { headers: { 'X-Guest-Token': string } } {
  return { headers: { 'X-Guest-Token': token } }
}

export const dateInviteGuestAPI = {
  getView: (token: string) =>
    request.get<GuestViewData>('/v1/date-invites/guest/view', guestHeaders(token)),
  submitResponse: (token: string, data: GuestResponseSubmitData) =>
    request.post<GuestViewData>('/v1/date-invites/guest/response', data, guestHeaders(token)),
  rsvp: (token: string, data: GuestRsvpData) =>
    request.post<GuestViewData>('/v1/date-invites/guest/rsvp', data, guestHeaders(token)),
}
