// src/api/workout-log.ts
import service from '@/core/request'
import type { PaginatedData } from '@/core/types'

import type {
  CreateWorkoutLogData,
  UpdateWorkoutLogData,
  WorkoutLogItem,
  WorkoutLogQueryParams,
} from '../types'

export const workoutLogAPI = {
  create: (data: CreateWorkoutLogData) => {
    return service.post<WorkoutLogItem>('/v1/workout-logs/', data)
  },

  list: (params: WorkoutLogQueryParams) => {
    return service.get<PaginatedData<WorkoutLogItem>>('/v1/workout-logs/', {
      params,
    })
  },

  update: (id: number, data: UpdateWorkoutLogData) => {
    return service.patch<WorkoutLogItem>(`/v1/workout-logs/${id}`, data)
  },

  delete: (id: number) => {
    return service.delete<boolean>(`/v1/workout-logs/${id}`)
  },
}
