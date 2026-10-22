import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import { listAllPages } from './listAllPages'
import type {
  BudgetItem,
  BudgetQueryParams,
  BudgetSummaryRead,
  BudgetSyncItem,
  BudgetSyncParams,
  CreateBudgetData,
  UpdateBudgetData,
} from '../types'

export const financeBudgetAPI = {
  list: (params?: BudgetQueryParams) => {
    return request.get<PaginatedData<BudgetItem>>('/v1/finance/budgets/', {
      params: { per_page: FINANCE_LOAD_ALL_PER_PAGE, ...params },
    })
  },

  /** 載入全部：後端 per_page 上限 100，超過一頁時分頁取完（C-X03-2） */
  listAll: (params?: BudgetQueryParams) => {
    return listAllPages<BudgetItem, BudgetQueryParams>(financeBudgetAPI.list, params)
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動（含 items、含已刪除） */
  sync: (params?: BudgetSyncParams) => {
    return request.get<PaginatedData<BudgetSyncItem>>('/v1/finance/budgets/sync', {
      params,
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
