import type { ApiResponse, PaginatedData } from '@/core/types'
import type {
  CustomerMealSessionMenuRead,
  CustomerMealSessionRead,
  CustomerMenuEntryRead,
} from '../types'

export const customerSession: CustomerMealSessionRead = {
  id: 18,
  service_date: '2026-11-04',
  meal_type: 'lunch',
  order_cutoff_at: '2026-11-04T02:30:00Z',
  pickup_start_at: '2026-11-04T03:30:00Z',
  pickup_end_at: '2026-11-04T05:30:00Z',
  is_accepting_orders: true,
}

export const customerDinner: CustomerMealSessionRead = {
  ...customerSession,
  id: 19,
  meal_type: 'dinner',
  pickup_start_at: '2026-11-04T10:00:00Z',
  pickup_end_at: '2026-11-04T11:00:00Z',
}

export const customerEntry: CustomerMenuEntryRead = {
  id: 31,
  menu_item_id: 7,
  name: '香煎雞腿',
  description: '附時蔬',
  price: 120,
  image_url: '/v1/files/public/chicken.jpg',
  calories: 450.5,
  protein: 30.25,
  fat: 15.5,
  carbohydrates: 40.12,
  sodium: 500,
  is_open_for_new: true,
  available_qty: 30,
}

export const customerEntryWithoutImage: CustomerMenuEntryRead = {
  ...customerEntry,
  id: 32,
  menu_item_id: 8,
  name: '蔬菜餐',
  description: null,
  image_url: null,
}
export const customerEntryStopped: CustomerMenuEntryRead = {
  ...customerEntryWithoutImage,
  id: 33,
  name: '停止供應的菜',
  is_open_for_new: false,
}
export const customerEntrySoldOut: CustomerMenuEntryRead = {
  ...customerEntryWithoutImage,
  id: 34,
  name: '售完的菜',
  available_qty: 0,
}
export const customerEntryStoppedAndSoldOut: CustomerMenuEntryRead = {
  ...customerEntryStopped,
  id: 35,
  available_qty: 0,
}

export const customerMenu: CustomerMealSessionMenuRead = {
  ...customerSession,
  items: [customerEntry, customerEntryWithoutImage, customerEntryStopped],
}

export function customerSessionPage(
  items: CustomerMealSessionRead[],
  total = items.length,
  page = 1,
): ApiResponse<PaginatedData<CustomerMealSessionRead>> {
  return {
    result: true,
    data: { items, total, page, per_page: 20, total_pages: Math.ceil(total / 20) },
  }
}
