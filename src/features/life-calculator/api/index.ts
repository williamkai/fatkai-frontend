import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateLifeCalculatorPersonData,
  CreateLifeGoalData,
  LifeCalculatorPerson,
  LifeGoal,
  LifeGoalQueryParams,
  UpdateLifeCalculatorPersonData,
  UpdateLifeGoalData,
} from '../types'

export const lifeCalculatorPersonAPI = {
  list: () => request.get<LifeCalculatorPerson[]>('/v1/life-calculator/people/'),
  create: (data: CreateLifeCalculatorPersonData) =>
    request.post<LifeCalculatorPerson>('/v1/life-calculator/people/', data),
  update: (id: number, data: UpdateLifeCalculatorPersonData) =>
    request.patch<LifeCalculatorPerson>(`/v1/life-calculator/people/${id}`, data),
  delete: (id: number) => request.delete<boolean>(`/v1/life-calculator/people/${id}`),
}

export const lifeGoalAPI = {
  list: (params?: LifeGoalQueryParams) =>
    request.get<PaginatedData<LifeGoal>>('/v1/life-calculator/goals/', { params }),
  create: (data: CreateLifeGoalData) => request.post<LifeGoal>('/v1/life-calculator/goals/', data),
  update: (id: number, data: UpdateLifeGoalData) =>
    request.patch<LifeGoal>(`/v1/life-calculator/goals/${id}`, data),
  delete: (id: number) => request.delete<boolean>(`/v1/life-calculator/goals/${id}`),
}
