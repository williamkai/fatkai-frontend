import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'

import type {
  CreateWorkoutLogData,
  UpdateWorkoutLogData,
  WorkoutLogItem,
  WorkoutLogQueryParams,
  WorkoutLogSyncItem,
  WorkoutLogSyncParams,
} from '../types'

export const workoutLogAPI = {
  create: (data: CreateWorkoutLogData) => {
    return request.post<WorkoutLogItem>('/v1/workout-logs/', data)
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動場次（含當下 sets、含已刪除） */
  sync: (params?: WorkoutLogSyncParams) => {
    return request.get<PaginatedData<WorkoutLogSyncItem>>('/v1/workout-logs/sync', {
      params,
    })
  },

  list: (params: WorkoutLogQueryParams) => {
    return request.get<PaginatedData<WorkoutLogItem>>('/v1/workout-logs/', {
      params,
    })
  },

  getById: (id: number) => {
    return request.get<WorkoutLogItem>(`/v1/workout-logs/${id}`)
  },

  update: (id: number, data: UpdateWorkoutLogData) => {
    return request.patch<WorkoutLogItem>(`/v1/workout-logs/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/workout-logs/${id}`)
  },
}
