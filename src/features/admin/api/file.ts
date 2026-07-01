import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type { AdminFileItem, AdminFileQueryParams, PurgeOrphansResult } from '../types'

export const adminFileAPI = {
  list: (params?: AdminFileQueryParams) => {
    return request.get<PaginatedData<AdminFileItem>>('/v1/files/', { params })
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/files/${id}`)
  },

  purgeOrphans: () => {
    return request.delete<PurgeOrphansResult>('/v1/files/purge-orphans')
  },
}
