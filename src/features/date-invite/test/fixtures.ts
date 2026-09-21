import type { GuestInviteLocation, GuestViewData, Location } from '../types'

export function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: null,
    note: null,
    image_url: null,
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

export function createGuestLocationOption(
  overrides: Partial<GuestInviteLocation> = {},
): GuestInviteLocation {
  return {
    id: 1,
    location: createLocation(),
    custom_message: null,
    ...overrides,
  }
}

export function createGuestViewData(overrides: Partial<GuestViewData> = {}): GuestViewData {
  return {
    view: 'form',
    title: '週末約會',
    style: 'normal',
    style_extra: null,
    available_start_at: '2026-10-10T00:00:00Z',
    available_end_at: '2026-10-12T23:59:59Z',
    locations: [createGuestLocationOption()],
    selected_location_id: null,
    selected_time_slots: [],
    message: null,
    finalized_location: null,
    finalized_date: null,
    finalized_period: null,
    ...overrides,
  }
}
