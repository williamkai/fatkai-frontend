/**
 * _template — scaffold for feature types.
 * Replace all "Template" prefixes with your feature name.
 */
import type { FoodScope } from '@/core/types'

// ─── Query params ───────────────────────────────────────────────────────────
export interface TemplateQueryParams {
  page?: number
  per_page?: number
  keyword?: string
  scope?: FoodScope         // remove if feature has no scope filter
  sort_by?: string
  order?: 'asc' | 'desc'
}

// ─── API response shape ─────────────────────────────────────────────────────
export interface TemplateItem {
  id: number
  title: string
  created_at: string
  updated_at: string
}

// ─── Create / Update DTOs ───────────────────────────────────────────────────
export interface CreateTemplateData {
  title: string
}

export type UpdateTemplateData = Partial<CreateTemplateData>

