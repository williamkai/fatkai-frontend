/**
 * 模組進頁／進階功能所需的額外依賴提示（對齊 known-design §20 與 route meta）。
 * 屬 routing／module-access 中立設定；Home 指南與 User 模組廣場各自消費，勿放在單一 Feature。
 */
import { SystemModuleCode } from '../types'

/**
 * 模組廣場／指南共用：進頁或進階功能所需的額外模組依賴提示（前端常數，非後端 Schema）
 */
export const MODULE_PAGE_DEPENDENCY_HINTS: Partial<Record<SystemModuleCode, string>> = {
  [SystemModuleCode.DIET_LOG]:
    '使用飲食紀錄頁需另開通體態紀錄（BODY_METRIC）與食物資料庫（FOOD_LIB）',
  [SystemModuleCode.WORKOUT_LOG]: '使用健身紀錄頁需另開通動作資料庫（EXERCISE_LIB）',
  [SystemModuleCode.NOTE]: '貼圖／上傳圖片需另開通檔案模組（FILES）',
  [SystemModuleCode.CHAT]: '僅用於「建立聊天室」；瀏覽與加入既有聊天室不需要此模組',
}
