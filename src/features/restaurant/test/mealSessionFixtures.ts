import type { ApiResponse, PaginatedData } from '@/core/types'

import type { MealSessionFormValue, MealSessionRead } from '../types'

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
