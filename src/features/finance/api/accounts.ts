import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { FINANCE_LOAD_ALL_PER_PAGE } from '../constants'
import { listAllPages } from './listAllPages'
import type {
  AccountItem,
  AccountQueryParams,
  AccountSyncItem,
  AccountSyncParams,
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

  /** 載入全部：後端 per_page 上限 100，超過一頁時分頁取完（C-X03-2） */
  listAll: (params?: AccountQueryParams) => {
    return listAllPages<AccountItem, AccountQueryParams>(financeAccountAPI.list, params)
  },

  /** 本地鏡像 Pull sync 用：依 updated_at 游標分頁取得異動（含已刪除） */
  sync: (params?: AccountSyncParams) => {
    return request.get<PaginatedData<AccountSyncItem>>('/v1/finance/accounts/sync', {
      params,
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
