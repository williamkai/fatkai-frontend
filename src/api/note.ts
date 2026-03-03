// src/api/note.ts
import request from '@/utils/request'
import type { PaginatedData } from '@/utils/types'

// ==========================================
//  1. Response Interfaces
// ==========================================

export interface NoteFileRead {
  url: string
  filename: string | null
  file_type: string | null
}

export interface NoteRead {
  id: number
  title: string
  content: string
  tags: string | null
  created_at: string
  updated_at: string
  images: NoteFileRead[] // 後端自動帶出的關聯圖片
}

// ==========================================
//  2. Input Interfaces
// ==========================================

export interface NoteCreate {
  title: string
  content: string
  tags?: string | null
}

export interface NoteUpdate {
  title?: string | null
  content?: string | null
  tags?: string | null
}

export interface NoteQueryParams {
  keyword?: string
  page?: number
  per_page?: number
}

// ==========================================
//  3. API Functions
// ==========================================

export const noteAPI = {
  create: (data: NoteCreate) => {
    return request.post<NoteRead>('/v1/notes/', data)
  },

  list: (params?: NoteQueryParams) => {
    return request.get<PaginatedData<NoteRead>>('/v1/notes/', { params })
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
}
