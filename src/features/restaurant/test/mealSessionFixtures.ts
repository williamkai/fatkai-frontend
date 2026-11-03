import type { ApiResponse, PaginatedData } from '@/core/types'

import type { MealSessionFormValue, MealSessionItemRead, MealSessionRead, MenuItem } from '../types'

export const mealSession: MealSessionRead = {
  id: 18,
  service_date: '2026-11-03',
  meal_type: 'lunch',
  status: 'draft',
  order_cutoff_at: '2026-11-03T02:30:00Z',
  pickup_start_at: '2026-11-03T03:30:00Z',
  pickup_end_at: '2026-11-03T05:30:00Z',
  is_accepting_orders: false,
  created_at: '2026-11-02T02:00:00Z',
  updated_at: '2026-11-02T02:00:00Z',
}

export const mealSessionForm: MealSessionFormValue = {
  service_date: '2026-11-03',
  meal_type: 'lunch',
  cutoff_date: '2026-11-03',
  cutoff_time: '10:30',
  pickup_start_time: '11:30',
  pickup_end_time: '13:30',
}

export const mealSessionPage = (
  items: MealSessionRead[],
): ApiResponse<PaginatedData<MealSessionRead>> => ({
  result: true,
  data: { items, total: items.length, page: 1, per_page: 20, total_pages: 1 },
})

export const menuItem: MenuItem = {
  id: 7,
  name: '香煎雞腿',
  description: null,
  price: 120,
  calories: 450,
  protein: 30,
  fat: 15,
  carbohydrates: 40,
  sodium: 500,
  is_active: true,
  image_url: null,
  created_at: mealSession.created_at,
  updated_at: mealSession.updated_at,
}

export const mealSessionItem: MealSessionItemRead = {
  id: 31,
  meal_session_id: mealSession.id,
  capacity: 30,
  sold_qty: 0,
  reserved_qty: 0,
  is_open_for_new: true,
  created_at: mealSession.created_at,
  updated_at: mealSession.updated_at,
  menu_item: {
    id: menuItem.id,
    name: menuItem.name,
    price: menuItem.price,
    image_url: menuItem.image_url,
    is_active: true,
    is_deleted: false,
  },
}
