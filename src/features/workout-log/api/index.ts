import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'

import type {
  CreateWorkoutLogData,
  UpdateWorkoutLogData,
  WorkoutLogItem,
  WorkoutLogQueryParams,
  WorkoutFilterMetadataParams,
  WorkoutFilterMetadataResponse,
  WorkoutAggregationParams,
  WorkoutDashboardResponse,
} from '../types'

export const workoutLogAPI = {
  create: (data: CreateWorkoutLogData) => {
    return request.post<WorkoutLogItem>('/v1/workout-logs/', data)
  },

  list: (params: WorkoutLogQueryParams) => {
    return request.get<PaginatedData<WorkoutLogItem>>('/v1/workout-logs/', {
      params,
    })
  },

  update: (id: number, data: UpdateWorkoutLogData) => {
    return request.patch<WorkoutLogItem>(`/v1/workout-logs/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/workout-logs/${id}`)
  },

  getFiltersMetadata: (params: WorkoutFilterMetadataParams) => {
    return request.get<WorkoutFilterMetadataResponse>('/v1/workout-logs/filters/metadata', {
      params,
    })
  },
  getDashboard: (data: WorkoutAggregationParams) => {
    return request.post<WorkoutDashboardResponse>('/v1/workout-logs/dashboard', data)
  },
}
