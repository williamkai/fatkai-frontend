import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  BudgetItem,
  BudgetQueryParams,
  BudgetSummaryRead,
  CreateBudgetData,
  UpdateBudgetData,
} from '../types'

export const financeBudgetAPI = {
  // per_page=100: budgets 為 load-all 風格（無分頁 UI），對齊 accounts/categories 模式
  list: (params?: BudgetQueryParams) => {
    return request.get<PaginatedData<BudgetItem>>('/v1/finance/budgets/', {
      params: { per_page: 100, ...params },
    })
  },

  getById: (id: number) => {
    return request.get<BudgetItem>(`/v1/finance/budgets/${id}`)
  },

  getSummary: (id: number) => {
    return request.get<BudgetSummaryRead>(`/v1/finance/budgets/${id}/summary`)
  },

  listActiveSummaries: () => {
    return request.get<BudgetSummaryRead[]>('/v1/finance/budgets/summaries')
  },

  create: (data: CreateBudgetData) => {
    return request.post<BudgetItem>('/v1/finance/budgets/', data)
  },

  update: (id: number, data: UpdateBudgetData) => {
    return request.patch<BudgetItem>(`/v1/finance/budgets/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/finance/budgets/${id}`)
  },
}
