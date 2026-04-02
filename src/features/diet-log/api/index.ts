import service from '@/core/request'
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
    return service.post<DietLogItem>('/v1/diet-logs/', data)
  },

  createBatch: (data: BatchCreateDietLogData) => {
    return service.post<DietLogItem[]>('/v1/diet-logs/batch', data)
  },

  list: (params: DietLogQueryParams) => {
    return service.get<PaginatedData<DietLogItem>>('/v1/diet-logs/', { params })
  },

  getSummary: (params: DietLogQueryParams) => {
    return service.get<PaginatedData<DailySummary>>('/v1/diet-logs/summary', { params })
  },

  update: (id: number, data: UpdateDietLogData) => {
    return service.patch<DietLogItem>(`/v1/diet-logs/${id}`, data)
  },

  delete: (id: number) => {
    return service.delete<boolean>(`/v1/diet-logs/${id}`)
  },

  getDashboard: (params: DietLogDashboardParams) => {
    return service.get<DailyDietDashboard>('/v1/diet-logs/dashboard', { params })
  },
}
