// src/api/exercise.ts
import request from '@/core/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseQueryParams,
  UpdateExerciseData,
} from '../types'

export const exerciseAPI = {
  create: (data: CreateExerciseData) => {
    return request.post<ExerciseItem>('/v1/exercises/', data)
  },

  list: (params?: ExerciseQueryParams) => {
    return request.get<PaginatedData<ExerciseItem>>('/v1/exercises/', {
      params,
    })
  },

  getById: (id: number) => {
    return request.get<ExerciseItem>(`/v1/exercises/${id}`)
  },

  update: (id: number, data: UpdateExerciseData) => {
    return request.patch<ExerciseItem>(`/v1/exercises/${id}`, data)
  },

  delete: (id: number) => {
    // ★ 對齊後端回傳 ResponseSchema[bool]
    return request.delete<boolean>(`/v1/exercises/${id}`)
  },
}
