// src/utils/constants.ts
import { SystemModuleCode, UserRole } from '@/core/types'

/**
 * 角色顯示名稱對應表
 * Record<UserRole, string> 確保我們不會漏掉任何一個角色的定義
 */
export const ROLE_NAME_MAP: Record<UserRole, string> = {
  [UserRole.USER]: '正式會員',
  [UserRole.ADMIN]: '系統管理員',
}

/**
 * 模組顯示名稱對應表
 */
export const MODULE_NAME_MAP: Record<SystemModuleCode, string> = {
  [SystemModuleCode.DIET_LOG]: '飲食紀錄模組',
  [SystemModuleCode.FOOD_LIB]: '食物資料庫模組',
  [SystemModuleCode.WORKOUT_LOG]: '健身紀錄模組',
  [SystemModuleCode.EXERCISE_LIB]: '動作資料庫模組',
  [SystemModuleCode.NOTE]: '筆記模組',
  [SystemModuleCode.FILE]: '檔案保存模組',
}
