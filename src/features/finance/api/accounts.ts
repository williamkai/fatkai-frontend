import request from '@/core/http/request'
import type { AccountItem, CreateAccountData, UpdateAccountData } from '../types'

export const financeAccountAPI = {
  list: () => {
    return request.get<AccountItem[]>('/v1/finance/accounts/')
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
}
