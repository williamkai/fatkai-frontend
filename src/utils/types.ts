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
  data: T // 真正的資料 payload
  status_code?: number // HTTP 狀態碼備份 200 401 ...
}

/**
 * 分頁回應結構 (列表頁專用)
 * 用法: ApiResponse<PaginatedData<FoodItem>>
 * 對應後端 PageData 模型 (欄位扁平化)
 */
export interface PaginatedData<T> {
  items: T[]
  total: number       // 總筆數
  page: number        // 當前頁碼
  per_page: number    // 每頁顯示筆數 (對齊後端 per_page)
  total_pages: number // 總頁數 (對齊後端 total_pages)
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
