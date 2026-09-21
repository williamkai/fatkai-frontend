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
  InviteQueryParams,
  Location,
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
  delete: (id: number) => request.delete<boolean>(`/v1/date-invites/locations/${id}`),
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
  // 批次改候選地點的 custom_message／顯示順序，一次打一支 API；換地點本身或新增/移除候選
  // 地點不走這支，且僅在任務 status=open 時可呼叫，定案後後端會拒絕
  updateLocations: (inviteId: number, data: UpdateInviteLocationsData) =>
    request.patch<Invite>(`/v1/date-invites/${inviteId}/locations`, data),
}

// 訪客端：免登入，靠 token 存取，不需要 CurrentUser
export const dateInviteGuestAPI = {
  getView: (token: string) => request.get<GuestViewData>(`/v1/date-invites/guest/${token}`),
  submitResponse: (token: string, data: GuestResponseSubmitData) =>
    request.post<GuestViewData>(`/v1/date-invites/guest/${token}/response`, data),
  rsvp: (token: string, data: GuestRsvpData) =>
    request.post<GuestViewData>(`/v1/date-invites/guest/${token}/rsvp`, data),
}
