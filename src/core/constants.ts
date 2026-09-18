/**
 * 全站常數：聯絡資訊、靜態圖檔路徑、角色顯示名、活動量與模組文案等（無副作用）。
 */
import { ActivityLevel, SystemModuleCode, UserRole } from './types'

/** 對外聯絡（關於頁、頁尾） */
export const SITE_CONTACT = {
  githubUrl: 'https://github.com/williamkai',
  email: 'williamkai@fatkai.idv.tw',
} as const

/** 站點域名（舊域公告、canonical 連結） */
export const SITE_DOMAIN = {
  legacyHost: 'fatkai.top',
  canonicalOrigin: 'https://fatkai.idv.tw',
} as const

/**
 * GitHub 標誌圖檔（請放 public/images/github.png，網址為 /images/github.png）
 * 換檔名或路徑時只改此常數即可。
 */
export const GITHUB_MARK_IMAGE_SRC = '/images/github.png' as const

/**
 * 角色顯示名稱對應表
 */
export const ROLE_NAME_MAP: Record<UserRole, string> = {
  [UserRole.USER]: '正式會員',
  [UserRole.ADMIN]: '系統管理員',
}

/**
 * 模組顯示名稱對應表
 */
export const MODULE_NAME_MAP: Record<SystemModuleCode, string> = {
  [SystemModuleCode.FOOD_LIB]: '食物資料庫模組',
  [SystemModuleCode.EXERCISE_LIB]: '動作資料庫模組',
  [SystemModuleCode.BODY_METRIC]: '身體數據模組',
  [SystemModuleCode.DIET_LOG]: '飲食紀錄模組',
  [SystemModuleCode.WORKOUT_LOG]: '健身紀錄模組',
  [SystemModuleCode.NOTE]: '筆記模組',
  [SystemModuleCode.FILES]: '檔案保存模組',
  [SystemModuleCode.FINANCE]: '財務記帳模組',
  [SystemModuleCode.CHAT]: '聊天室建立模組',
  [SystemModuleCode.DATE_INVITE]: '約會邀請模組',
}

/**
 * 活動量等級顯示名稱對應表
 */
export const ACTIVITY_LEVEL_LABEL: Record<ActivityLevel, string> = {
  [ActivityLevel.SEDENTARY]: '久坐 (幾乎不運動)',
  [ActivityLevel.LIGHT]: '輕度 (每週 1-3 天)',
  [ActivityLevel.MODERATE]: '中度 (每週 3-5 天)',
  [ActivityLevel.ACTIVE]: '高度 (每週 6-7 天)',
  [ActivityLevel.VERY_ACTIVE]: '極高 (每天高強度)',
}

/** 輸入 UI 精度（對齊 fatkai-api numeric.py；不做業務 round） */
export const NUTRITION_INPUT = {
  calories: { precision: 1, step: 0.1 },
  macros: { precision: 2, step: 0.01 },
  sodium: { precision: 0, step: 1 },
  /** 食物定義：每份數量／包裝份數（手 key 為主） */
  serving: { precision: 2, step: 0.01 },
  /** 飲食紀錄：攝取份數（上下鈕 ±0.5；仍可手 key 至 2 位） */
  servingCount: { precision: 2, step: 0.5 },
} as const

export const BODY_METRIC_INPUT = {
  measure: { precision: 2, step: 0.01 },
} as const

export const WORKOUT_INPUT = {
  weight: { precision: 2, step: 0.01 },
  rpe: { precision: 1, step: 0.1 },
} as const

/** 對齊 fatkai-api：batch items / session sets 上限（M-R3-12） */
export const DIET_LOG_BATCH_MAX_ITEMS = 100
export const WORKOUT_SETS_MAX_PER_SESSION = 100
/** 對齊 fatkai-api：FINANCE_BUDGET_ITEMS_MAX（L-SP3-01） */
export const FINANCE_BUDGET_ITEMS_MAX = 100

/** 區間歷史（Workout／Body Metric）單次載入上限；後端 per_page 上限為 100（M-R2-20） */
export const HISTORY_RANGE_PAGE_SIZE = 100
export const HISTORY_RANGE_MAX_ITEMS = 500
