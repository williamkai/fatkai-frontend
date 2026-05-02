/**
 * _template — scaffold for new feature API layers.
 * Copy this file to features/<feature-name>/api/index.ts and replace placeholders.
 *
 * Rules:
 *   - HTTP calls only. No ElMessage, no business logic, no if/else decisions.
 *   - All methods must be typed via generics: request.get<T>(), request.post<T>(), etc.
 */
import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import type { CreateTemplateData, TemplateItem, TemplateQueryParams, UpdateTemplateData } from '../types'

export const templateAPI = {
  list:    (params?: TemplateQueryParams)           => request.get<PaginatedData<TemplateItem>>('/v1/templates/', { params }),
  getById: (id: number)                             => request.get<TemplateItem>(`/v1/templates/${id}`),
  create:  (data: CreateTemplateData)               => request.post<TemplateItem>('/v1/templates/', data),
  update:  (id: number, data: UpdateTemplateData)   => request.patch<TemplateItem>(`/v1/templates/${id}`, data),
  delete:  (id: number)                             => request.delete<void>(`/v1/templates/${id}`),
}

