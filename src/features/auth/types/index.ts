// features/_template/types/index.ts

export interface TemplateItem {
  id: number | string
  name: string
  createdAt: string
}

export interface TemplateQuery {
  keyword?: string
  page?: number
  pageSize?: number
}

// 如果你有統一的後端回傳格式，可以先定義在這裡或引用全域的
export interface ApiResponse<T = unknown> {
  data: T
  message: string
  status: number
}
