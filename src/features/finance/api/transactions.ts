import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  UpdateTransactionData,
} from '../types'

export const financeTransactionAPI = {
  list: (params?: TransactionQueryParams) => {
    return request.get<PaginatedData<TransactionItem>>('/v1/finance/transactions/', { params })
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
