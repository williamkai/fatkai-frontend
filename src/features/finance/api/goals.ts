import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type { CreateGoalData, GoalItem, GoalQueryParams, UpdateGoalData } from '../types'

export const financeGoalAPI = {
  // per_page=100: goals 為 load-all 風格（無分頁 UI），對齊 accounts/categories 模式
  list: (params?: GoalQueryParams) => {
    return request.get<PaginatedData<GoalItem>>('/v1/finance/goals/', {
      params: { per_page: 100, ...params },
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

  updateProgress: (id: number, current_amount: number) => {
    return request.patch<GoalItem>(`/v1/finance/goals/${id}/progress`, { current_amount })
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/finance/goals/${id}`)
  },
}
