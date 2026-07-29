import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import type { CreateGoalData, GoalItem, GoalQueryParams, UpdateGoalData } from '../types'

export const financeGoalAPI = {
  list: (params?: GoalQueryParams) => {
    return request.get<PaginatedData<GoalItem>>('/v1/finance/goals/', {
      params: { per_page: FINANCE_LOAD_ALL_PER_PAGE, ...params },
    })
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
