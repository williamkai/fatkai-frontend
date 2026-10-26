/**
 * 角色／模組的顯示文案與模組依賴提示（前端常數，非後端 Schema）。
 * 多個 feature（Home、User、Onboarding）與 auth store 共用，勿放在單一 Feature。
 */
import { SystemModuleCode, UserRole } from '@/core/types'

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
  [SystemModuleCode.BODY_METRIC]: '體態紀錄模組',
  [SystemModuleCode.DIET_LOG]: '飲食紀錄模組',
  [SystemModuleCode.WORKOUT_LOG]: '健身紀錄模組',
  [SystemModuleCode.NOTE]: '筆記模組',
  [SystemModuleCode.FILES]: '檔案模組',
  [SystemModuleCode.FINANCE]: '記帳理財模組',
  [SystemModuleCode.CHAT]: '聊天室建立模組',
  [SystemModuleCode.DATE_INVITE]: '約會邀請模組',
  [SystemModuleCode.IMAGE_TOON]: '圖片轉換模組',
  [SystemModuleCode.FITNESS_COACHING]: '教練工具模組',
  [SystemModuleCode.FOOD_RECOMMENDATION]: '食物推薦模組',
}

/**
 * 模組進頁／進階功能所需的額外依賴提示（對齊 known-design §20 與 route meta），模組廣場／指南共用
 */
export const MODULE_PAGE_DEPENDENCY_HINTS: Partial<Record<SystemModuleCode, string>> = {
  [SystemModuleCode.DIET_LOG]:
    '使用飲食紀錄頁需另開通體態紀錄（BODY_METRIC）與食物資料庫（FOOD_LIB）',
  [SystemModuleCode.WORKOUT_LOG]: '使用健身紀錄頁需另開通動作資料庫（EXERCISE_LIB）',
  [SystemModuleCode.NOTE]: '貼圖／上傳圖片需另開通檔案模組（FILES）',
  [SystemModuleCode.CHAT]: '僅用於「建立聊天室」；瀏覽與加入既有聊天室不需要此模組',
}
