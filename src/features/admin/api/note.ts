import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminNotePendingItem,
  AdminNotePendingQueryParams,
  AdminNoteReviewResult,
} from '../types'

export const adminNoteAPI = {
  /** 命名為 list（而非 listPending）以符合 useBaseList 的 BaseApi 介面。 */
  list: (params?: AdminNotePendingQueryParams) => {
    return request.get<PaginatedData<AdminNotePendingItem>>('/v1/admin/notes/pending', { params })
  },

  approve: (id: number) => {
    return request.patch<AdminNoteReviewResult>(`/v1/admin/notes/${id}/approve`)
  },

  reject: (id: number) => {
    return request.patch<AdminNoteReviewResult>(`/v1/admin/notes/${id}/reject`)
  },
}
