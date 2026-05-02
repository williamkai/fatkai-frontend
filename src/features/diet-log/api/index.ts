import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  BatchCreateDietLogData,
  CreateDietLogData,
  DailySummary,
  DietLogItem,
  DietLogQueryParams,
  UpdateDietLogData,
  DailyDietDashboard,
  DietLogDashboardParams,
} from '../types'

export const dietLogAPI = {
  create: (data: CreateDietLogData) => {
    return request.post<DietLogItem>('/v1/diet-logs/', data)
  },

  createBatch: (data: BatchCreateDietLogData) => {
    return request.post<DietLogItem[]>('/v1/diet-logs/batch', data)
  },

  list: (params: DietLogQueryParams) => {
    return request.get<PaginatedData<DietLogItem>>('/v1/diet-logs/', { params })
  },

  getSummary: (params: DietLogQueryParams) => {
    return request.get<PaginatedData<DailySummary>>('/v1/diet-logs/summary', { params })
  },

  update: (id: number, data: UpdateDietLogData) => {
    return request.patch<DietLogItem>(`/v1/diet-logs/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/diet-logs/${id}`)
  },

  getDashboard: (params: DietLogDashboardParams) => {
    return request.get<DailyDietDashboard>('/v1/diet-logs/dashboard', { params })
  },
}
