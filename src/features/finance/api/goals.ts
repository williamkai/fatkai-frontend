import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import { listAllPages } from './listAllPages'
import type {
  CreateGoalData,
  GoalItem,
  GoalQueryParams,
  GoalSyncItem,
  GoalSyncParams,
  UpdateGoalData,
} from '../types'

export const financeGoalAPI = {
  list: (params?: GoalQueryParams) => {
    return request.get<PaginatedData<GoalItem>>('/v1/finance/goals/', {
      params: { per_page: FINANCE_LOAD_ALL_PER_PAGE, ...params },
    })
  },

  /** 載入全部：後端 per_page 上限 100，超過一頁時分頁取完（C-X03-2） */
  listAll: (params?: GoalQueryParams) => {
    return listAllPages<GoalItem, GoalQueryParams>(financeGoalAPI.list, params)
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動（含已刪除） */
  sync: (params?: GoalSyncParams) => {
    return request.get<PaginatedData<GoalSyncItem>>('/v1/finance/goals/sync', {
      params,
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
