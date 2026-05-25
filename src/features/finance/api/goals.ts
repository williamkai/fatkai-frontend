import request from '@/core/http/request'
import type { CreateGoalData, GoalItem, GoalQueryParams, UpdateGoalData } from '../types'

export const financeGoalAPI = {
  list: (params?: GoalQueryParams) => {
    return request.get<GoalItem[]>('/v1/finance/goals/', { params })
  },

  getById: (id: number) => {
    return request.get<GoalItem>(`/v1/finance/goals/${id}`)
  },

  create: (data: CreateGoalData) => {
    return request.post<GoalItem>('/v1/finance/goals/', data)
  },

  update: (id: number, data: UpdateGoalData) => {
    return request.patch<GoalItem>(`/v1/finance/goals/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/finance/goals/${id}`)
  },
}
