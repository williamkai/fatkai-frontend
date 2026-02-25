// src/utils/types.ts

// ==========================================
//  1. 核心回應結構 (Core Response Schema)
// ==========================================

/**
 * 後端 API 的標準外殼
 * @template T - 泛型，代表 data 裡面的具體資料型別，預設為 unknown
 */
export interface ApiResponse<T = unknown> {
  result: boolean // 業務邏輯是否成功
  code?: string // 錯誤代碼 (如: AUTH_TOKEN_EXPIRED)
  message?: string // 給使用者看的訊息
  //detail?: string // 給工程師看的除錯訊息
  data: T // 真正的資料 payload
  status_code?: number // HTTP 狀態碼備份
}

/**
 * 分頁回應結構 (列表頁專用)
 * 用法: ApiResponse<PaginatedData<FoodItem>>
 */
// 定義分頁資訊的細節 (Pagination Meta)
export interface PaginationMeta {
  total: number
  page: number
  per_page: number
  total_pages: number
}

// ★★★ 修正後的分頁回應結構 ★★★
// 對應後端回傳的: { items: [...], pagination: { ... } }
export interface PaginatedData<T> {
  items: T[]
  total: number // 總筆數
  page: number // 當前頁碼
  size: number // 每頁筆數 (後端 Schema 叫 size)
  pages: number // 總頁數 (後端 Schema 叫 pages)
}

export interface MenuItem {
  name: string
  path?: string // 如果有子選單，path 可以是 undefined
  children?: MenuItem[]
}

// ==========================================
//  2. 全域列舉 (Global Enums)
// ==========================================

export type FoodScope = 'all' | 'mine' | 'smart'
export type ExerciseScope = 'all' | 'mine' | 'smart'

/**
 * 使用者角色
 */
export enum UserRole {
  APPLICANT = 3, // 申請中
  USER = 2, // 正式會員
  ADMIN = 1, // 管理員
}
