import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  CommentCreate,
  CommentQueryParams,
  CommentRead,
  CommentThreadRead,
  CommentUpdate,
  NoteCreate,
  NoteGuideType,
  NoteListRead,
  NotePublicListRead,
  NotePublicQueryParams,
  NotePublicRead,
  NoteQueryParams,
  NoteRead,
  NoteUpdate,
} from '../types'

export const noteAPI = {
  create: (data: NoteCreate) => {
    return request.post<NoteRead>('/v1/notes/', data)
  },

  list: (params?: NoteQueryParams) => {
    return request.get<PaginatedData<NoteListRead>>('/v1/notes/', { params })
  },

  getById: (id: number) => {
    return request.get<NoteRead>(`/v1/notes/${id}`)
  },

  update: (id: number, data: NoteUpdate) => {
    return request.patch<NoteRead>(`/v1/notes/${id}`, data)
  },

  delete: (id: number) => {
    return request.delete<boolean>(`/v1/notes/${id}`)
  },

  publicList: (params?: NotePublicQueryParams) => {
    return request.get<PaginatedData<NotePublicListRead>>('/v1/notes/public/', { params })
  },

  publicGetById: (id: number) => {
    return request.get<NotePublicRead>(`/v1/notes/public/${id}`)
  },

  /** 站方撰寫的公開導覽文章；該類型尚無文章時回空陣列（非 404） */
  publicGuides: (type: NoteGuideType) => {
    return request.get<NotePublicRead[]>('/v1/notes/public/guides', { params: { type } })
  },
}

export const commentAPI = {
  list: (noteId: number, params?: CommentQueryParams) => {
    return request.get<PaginatedData<CommentThreadRead>>(`/v1/notes/${noteId}/comments`, {
      params,
    })
  },

  mine: (noteId: number) => {
    return request.get<number[]>(`/v1/notes/${noteId}/comments/mine`)
  },

  create: (noteId: number, data: CommentCreate) => {
    return request.post<CommentRead>(`/v1/notes/${noteId}/comments`, data)
  },

  update: (noteId: number, commentId: number, data: CommentUpdate) => {
    return request.patch<CommentRead>(`/v1/notes/${noteId}/comments/${commentId}`, data)
  },

  delete: (noteId: number, commentId: number) => {
    return request.delete<boolean>(`/v1/notes/${noteId}/comments/${commentId}`)
  },
}
