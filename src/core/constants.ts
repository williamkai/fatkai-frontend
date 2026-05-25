/**
 * 全站常數：聯絡資訊、靜態圖檔路徑、角色顯示名、活動量與模組文案等（無副作用）。
 */
import { ActivityLevel, SystemModuleCode, UserRole } from './types'

/** 對外聯絡（關於頁、頁尾） */
export const SITE_CONTACT = {
  githubUrl: 'https://github.com/williamkai',
  email: 'williamkai@fatkai.top',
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
  [SystemModuleCode.FILE]: '檔案保存模組',
  [SystemModuleCode.FINANCE]: '財務記帳模組',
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
  [ActivityLevel.EXTRA_ACTIVE]: '極端 (運動員/勞力密集)',
}
