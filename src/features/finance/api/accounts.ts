import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import type {
  AccountItem,
  AccountQueryParams,
  CloseAccountData,
  CreateAccountData,
  PartitionAccountData,
  UpdateAccountData,
} from '../types'

export const financeAccountAPI = {
  list: (params?: AccountQueryParams) => {
    return request.get<PaginatedData<AccountItem>>('/v1/finance/accounts/', {
      params: { per_page: FINANCE_LOAD_ALL_PER_PAGE, ...params },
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
