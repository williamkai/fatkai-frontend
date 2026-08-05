import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  TransactionSyncItem,
  TransactionSyncParams,
  UpdateTransactionData,
} from '../types'

export const financeTransactionAPI = {
  list: (params?: TransactionQueryParams) => {
    return request.get<PaginatedData<TransactionItem>>('/v1/finance/transactions/', { params })
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動（含已刪除） */
  sync: (params?: TransactionSyncParams) => {
    return request.get<PaginatedData<TransactionSyncItem>>('/v1/finance/transactions/sync', {
      params,
    })
  },

  getById: (id: number) => {
    return request.get<TransactionItem>(`/v1/finance/transactions/${id}`)
  },

  create: (data: CreateTransactionData) => {
    return request.post<TransactionItem>('/v1/finance/transactions/', data)
  },

  update: (id: number, data: UpdateTransactionData) => {
    return request.patch<TransactionItem>(`/v1/finance/transactions/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/finance/transactions/${id}`)
  },
}
