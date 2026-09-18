export type DateInviteTimePeriod = 'full_day' | 'morning' | 'afternoon' | 'evening'

export type DateInviteStatus = 'open' | 'finalized'

export type DateInviteGuestStatus = 'pending' | 'responded' | 'confirmed' | 'withdrawn'

export interface TimeSlot {
  date: string
  period: DateInviteTimePeriod
}

// ── 地點庫 ──────────────────────────────────────────────

export interface Location {
  id: number
  name: string
  address: string | null
  note: string | null
  image_url: string | null
  image_file_id: number | null
  map_url: string | null
}

export interface CreateLocationData {
  name: string
  address?: string | null
  note?: string | null
  image_url?: string | null
  image_file_id?: number | null
  map_url?: string | null
}

export interface UpdateLocationData {
  name?: string
  address?: string | null
  note?: string | null
  image_url?: string | null
  image_file_id?: number | null
  map_url?: string | null
}

// ── 約會邀請任務（Owner 端）──────────────────────────────

export interface InviteLocationInput {
  location_id: number
  custom_message?: string | null
}

export interface CreateInviteData {
  title: string
  available_start_at: string
  available_end_at: string
  expires_at: string
  locations: InviteLocationInput[]
}

export interface UpdateInviteData {
  title?: string
  available_start_at?: string
  available_end_at?: string
  expires_at?: string
}

export interface InviteLocationRead {
  id: number
  location: Location
  custom_message: string | null
  is_finalized: boolean
  sort_order: number
}

export interface GuestResponse {
  selected_location_id: number | null
  selected_time_slots: TimeSlot[] | null
  submitted_at: string | null
}

export interface Guest {
  id: number
  token: string
  guest_label: string | null
  status: DateInviteGuestStatus
  created_at: string
  response: GuestResponse | null
}

export interface CreateGuestData {
  guest_label?: string | null
}

export interface Invite {
  id: number
  title: string
  status: DateInviteStatus
  available_start_at: string
  available_end_at: string
  expires_at: string
  finalized_date: string | null
  finalized_period: DateInviteTimePeriod | null
  locations: InviteLocationRead[]
  guests: Guest[]
  created_at: string
  updated_at: string
}

export interface InviteListItem {
  id: number
  title: string
  status: DateInviteStatus
  available_start_at: string
  available_end_at: string
  expires_at: string
  finalized_date: string | null
  finalized_period: DateInviteTimePeriod | null
  created_at: string
}

export interface InviteQueryParams {
  page?: number
  per_page?: number
}

export interface FinalizeData {
  location_id: number
  finalized_date: string
  finalized_period: DateInviteTimePeriod
}

// ── 訪客端（免登入，靠 token）──────────────────────────────

export type GuestView =
  | 'form'
  | 'finalized_rsvp'
  | 'finalized_confirmed'
  | 'withdrawn'
  | 'expired'
  | 'trip_recap'

export interface GuestInviteLocation {
  id: number
  location: Location
  custom_message: string | null
}

export interface GuestViewData {
  view: GuestView
  title: string | null
  available_start_at: string | null
  available_end_at: string | null
  locations: GuestInviteLocation[]
  selected_location_id: number | null
  selected_time_slots: TimeSlot[]
  finalized_location: Location | null
  finalized_date: string | null
  finalized_period: DateInviteTimePeriod | null
}

export interface GuestResponseSubmitData {
  attending: boolean
  selected_location_id?: number | null
  selected_time_slots?: TimeSlot[]
}

export interface GuestRsvpData {
  attending: boolean
}
