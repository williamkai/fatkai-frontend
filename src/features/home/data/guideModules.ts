import { SystemModuleCode } from '@/core/types'

/** 指南內模組分組（對應導覽「紀錄／資料庫／其他」概念） */
export type GuideModuleCategory = 'records' | 'libraries' | 'other'

export const GUIDE_MODULE_CATEGORY_LABEL: Record<GuideModuleCategory, string> = {
  records: '紀錄類模組',
  libraries: '資料庫類模組',
  other: '其他模組',
}

export interface GuideModuleEntry {
  code: SystemModuleCode
  /** 功能入口路徑；前端尚未掛路由時為 null */
  routePath: string | null
  summary: string
  bullets: readonly string[]
  category: GuideModuleCategory
  guideLink: { name: string; hash?: string }
}

/** 首頁／指南卡片用圖示（與 MODULE_NAME_MAP 分開，僅供視覺區隔） */
export const GUIDE_MODULE_ICONS: Record<SystemModuleCode, string> = {
  [SystemModuleCode.DIET_LOG]: '🍽️',
  [SystemModuleCode.WORKOUT_LOG]: '🏋️',
  [SystemModuleCode.BODY_METRIC]: '📏',
  [SystemModuleCode.FOOD_LIB]: '🍱',
  [SystemModuleCode.EXERCISE_LIB]: '💪',
  [SystemModuleCode.NOTE]: '📝',
  [SystemModuleCode.FILE]: '📁',
}

/**
 * 網站功能指南：各模組說明（顯示名稱請用 MODULE_NAME_MAP[code]）
 */
export const GUIDE_MODULES: readonly GuideModuleEntry[] = [
  {
    code: SystemModuleCode.DIET_LOG,
    routePath: '/diet-log',
    category: 'records',
    summary: '每日飲食與營養攝取紀錄，協助量化飲食習慣。',
    bullets: ['建立與管理飲食紀錄', '與食物資料庫搭配查詢營養資訊'],
    guideLink: { name: 'guide-diet' },
  },
  {
    code: SystemModuleCode.FOOD_LIB,
    routePath: '/food-library',
    category: 'libraries',
    summary: '個人與系統食物項目查詢、建立與維護。',
    bullets: ['搜尋與建立食物項目', '供飲食紀錄引用營養數據'],
    guideLink: { name: 'guide-food-lib' },
  },
  {
    code: SystemModuleCode.EXERCISE_LIB,
    routePath: '/exercise-library',
    category: 'libraries',
    summary: '訓練動作資料查詢、建立與維護。',
    bullets: ['搜尋與建立動作項目', '供健身紀錄引用'],
    guideLink: { name: 'guide-exercise-lib' },
  },
  {
    code: SystemModuleCode.WORKOUT_LOG,
    routePath: '/workout-log',
    category: 'records',
    summary: '訓練課表與每次運動內容的紀錄與追蹤。',
    bullets: ['紀錄組數、重量與訓練感受', '與動作資料庫搭配使用'],
    guideLink: { name: 'guide-workout' },
  },
  {
    code: SystemModuleCode.BODY_METRIC,
    routePath: '/body-metric',
    category: 'records',
    summary: '身體數據（如體重、體態指標）的長期紀錄與觀察。',
    bullets: ['定期紀錄身體數據', '與飲食、訓練數據互相參照'],
    guideLink: { name: 'guide-body-metric' },
  },

  {
    code: SystemModuleCode.NOTE,
    routePath: '/note',
    category: 'other',
    summary: '個人筆記：新增、編輯與管理文字、圖片內容。',
    bullets: ['筆記清單與內容編輯', '需開通筆記模組後自導覽進入'],
    guideLink: { name: 'guide-note' },
  },
]

export const guideMenuToc: BaseTocItem[] = [
  // 基礎篇
  { level: 1, text: '新手上路與規範', path: '/guide' },
  { level: 2, text: '系統使用規範', path: '/guide', hash: '#rules' },
  { level: 2, text: '註冊與信箱驗證', path: '/guide', hash: '#registration' },
  { level: 2, text: '申請模組', path: '/guide', hash: '#account' },

  // 資料庫類
  { level: 1, text: '食物庫指南', path: '/guide/food-lib' },
  { level: 1, text: '動作庫指南', path: '/guide/exercise-lib' },

  // 紀錄類
  { level: 1, text: '飲食紀錄指南', path: '/guide/diet' },
  { level: 1, text: '健身紀錄指南', path: '/guide/workout' },
  { level: 1, text: '身體數據指南', path: '/guide/body-metric' },

  // 其他類
  { level: 1, text: '筆記功能指南', path: '/guide/note' },
  { level: 1, text: '檔案保存指南', path: '/guide/file' },
]
