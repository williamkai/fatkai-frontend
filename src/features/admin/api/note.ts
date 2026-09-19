import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminNoteListItem,
  AdminNotePendingQueryParams,
  AdminNotePublicQueryParams,
  AdminNoteReviewResult,
} from '../types'

export const adminNoteAPI = {
  /** 命名為 list（而非 listPending）以符合 useBaseList 的 BaseApi 介面。 */
  list: (params?: AdminNotePendingQueryParams) => {
    return request.get<PaginatedData<AdminNoteListItem>>('/v1/admin/notes/pending', { params })
  },

  listPublic: (params?: AdminNotePublicQueryParams) => {
    return request.get<PaginatedData<AdminNoteListItem>>('/v1/admin/notes/public', { params })
  },

  approve: (id: number) => {
    return request.patch<AdminNoteReviewResult>(`/v1/admin/notes/${id}/approve`)
  },

  reject: (id: number) => {
    return request.patch<AdminNoteReviewResult>(`/v1/admin/notes/${id}/reject`)
  },

  takedown: (id: number) => {
    return request.patch<AdminNoteReviewResult>(`/v1/admin/notes/${id}/takedown`)
  },
}
