import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type {
  NoteCreate,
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
}
