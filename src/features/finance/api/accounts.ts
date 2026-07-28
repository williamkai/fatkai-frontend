import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AccountItem,
  AccountQueryParams,
  CloseAccountData,
  CreateAccountData,
  PartitionAccountData,
  UpdateAccountData,
} from '../types'

export const financeAccountAPI = {
  // per_page=100: accounts用於下拉選單，需取全部；個人使用帳戶數量不會超過100
  list: (params?: AccountQueryParams) => {
    return request.get<PaginatedData<AccountItem>>('/v1/finance/accounts/', {
      params: { per_page: 100, ...params },
    })
  },

  getById: (id: number) => {
    return request.get<AccountItem>(`/v1/finance/accounts/${id}`)
  },

  create: (data: CreateAccountData) => {
    return request.post<AccountItem>('/v1/finance/accounts/', data)
  },

  update: (id: number, data: UpdateAccountData) => {
    return request.patch<AccountItem>(`/v1/finance/accounts/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/finance/accounts/${id}`)
  },

  close: (id: number, data: CloseAccountData) => {
    return request.post<boolean>(`/v1/finance/accounts/${id}/close`, data)
  },

  reactivate: (id: number) => {
    return request.post<AccountItem>(`/v1/finance/accounts/${id}/reactivate`)
  },

  partition: (parentId: number, data: PartitionAccountData) => {
    return request.post<AccountItem>(`/v1/finance/accounts/${parentId}/partition`, data)
  },
}
