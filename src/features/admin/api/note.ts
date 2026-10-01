import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  AdminNoteListItem,
  AdminNotePendingQueryParams,
  AdminNotePublicQueryParams,
  AdminNoteReviewDetail,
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

  /** 待審筆記全文與全部附件（僅 pending；非 pending 後端回錯誤） */
  getPending: (id: number) => {
    return request.get<AdminNoteReviewDetail>(`/v1/admin/notes/pending/${id}`)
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
