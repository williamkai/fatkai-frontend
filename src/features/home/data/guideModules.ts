import type { BaseTocItem } from '@/composables/useAppToc'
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
  [SystemModuleCode.DIET_LOG]: '/images/library/FoodLib.png',
  [SystemModuleCode.WORKOUT_LOG]: '/images/workout-log/WorkoutLog.png',
  [SystemModuleCode.BODY_METRIC]: '/images/body-metric/obesity.png',
  [SystemModuleCode.FOOD_LIB]: '/images/diet/bento.png',
  [SystemModuleCode.EXERCISE_LIB]: '/images/library/ExerciseLib.png',
  [SystemModuleCode.NOTE]: '/images/note/note.png',
  [SystemModuleCode.FILES]: '/images/file/file.png',
  [SystemModuleCode.FINANCE]: '/images/file/file.png',
}

/**
 * 模組廣場／指南共用：進頁所需的額外模組依賴提示（前端常數，非後端 Schema）
 */
export const MODULE_PAGE_DEPENDENCY_HINTS: Partial<Record<SystemModuleCode, string>> = {
  [SystemModuleCode.DIET_LOG]:
    '使用飲食紀錄頁需另開通體態紀錄（BODY_METRIC）與食物資料庫（FOOD_LIB）',
  [SystemModuleCode.WORKOUT_LOG]: '使用健身紀錄頁需另開通動作資料庫（EXERCISE_LIB）',
  [SystemModuleCode.NOTE]: '貼圖／上傳圖片需另開通檔案模組（FILES）',
}

/** 網站功能指南：各模組說明（顯示名稱請用 MODULE_NAME_MAP[code]） */
export const GUIDE_MODULES: readonly GuideModuleEntry[] = [
  {
    code: SystemModuleCode.DIET_LOG,
    routePath: '/diet-log',
    category: 'records',
    summary: '每日飲食與營養攝取紀錄；進頁需同時開通體態紀錄與食物資料庫。',
    bullets: [
      '建立與管理飲食紀錄',
      '與食物資料庫搭配查詢營養資訊',
      '進頁需另開通 BODY_METRIC 與 FOOD_LIB',
    ],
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
    summary: '訓練課表與每次運動內容的紀錄與追蹤；進頁需同時開通動作資料庫。',
    bullets: ['紀錄組數、重量與訓練感受', '與動作資料庫搭配使用', '進頁需另開通 EXERCISE_LIB'],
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
    summary: '個人筆記：新增、編輯與管理文字內容；內文貼圖需另開通檔案模組。',
    bullets: [
      '筆記清單與內容編輯',
      '需開通筆記模組後自導覽進入',
      '貼圖／上傳圖片需另開通檔案模組（FILES）',
    ],
    guideLink: { name: 'guide-note' },
  },
]

/** 側欄「其他指南」：跨頁切換（不參與捲動索引，與本頁目錄分開） */
export const guideHubLinks: readonly { text: string; path: string }[] = [
  { text: '新手上路與規範', path: '/guide' },
  { text: '食物庫導覽', path: '/guide/food-lib' },
  { text: '動作庫導覽', path: '/guide/exercise-lib' },
  { text: '飲食紀錄導覽', path: '/guide/diet' },
  { text: '健身紀錄導覽', path: '/guide/workout' },
  { text: '身體數據導覽', path: '/guide/body-metric' },
  { text: '筆記功能導覽', path: '/guide/note' },
  { text: '檔案保存導覽', path: '/guide/file' },
] as const

/**
 * 正規化指南路徑（供目錄與比對用）
 */
export function normalizeGuidePath(path: string): string {
  const trimmed = path.replace(/\/+$/, '')
  return trimmed === '' ? '/guide' : trimmed
}

/**
 * 本頁捲動目錄：項目數與順序必須與畫面上 `main h1, main h2, main h3` 一致（見 GuideView + useAppToc）
 */
const GUIDE_INTRO_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '新手上路與規範', path: '/guide' },
  { level: 2, text: '系統使用規範', path: '/guide', hash: '#rules' },
  { level: 2, text: '資料庫類：食物／動作', path: '/guide', hash: '#guide-module-database' },
  { level: 2, text: '紀錄類：飲食／健身／身體數據', path: '/guide', hash: '#guide-module-records' },
  { level: 2, text: '筆記與檔案', path: '/guide', hash: '#guide-module-other' },
  { level: 2, text: '註冊與信箱驗證', path: '/guide', hash: '#registration' },
  { level: 2, text: '申請模組', path: '/guide', hash: '#account' },
  { level: 3, text: '帳戶設定：基本資料', path: '/guide', hash: '#account-profile' },
  { level: 3, text: '模組廣場：申請開通', path: '/guide', hash: '#account-modules' },
]

const GUIDE_FOOD_LIB_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '食物庫導覽', path: '/guide/food-lib' },
  { level: 2, text: '開始導覽', path: '/guide/food-lib', hash: '#food-lib-start' },
  { level: 2, text: '新增食物資料', path: '/guide/food-lib', hash: '#food-lib-add' },
]

const GUIDE_EXERCISE_LIB_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '動作庫導覽', path: '/guide/exercise-lib' },
  { level: 2, text: '開始導覽', path: '/guide/exercise-lib', hash: '#exercise-lib-start' },
  { level: 2, text: '新增動作資料', path: '/guide/exercise-lib', hash: '#exercise-lib-add' },
]

const GUIDE_DIET_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '飲食紀錄導覽', path: '/guide/diet' },
  { level: 2, text: '主畫面：日期與餐別', path: '/guide/diet', hash: '#diet-start' },
  { level: 2, text: '營養分析與單筆調整', path: '/guide/diet', hash: '#diet-analysis' },
  { level: 2, text: '新增紀錄抽屜', path: '/guide/diet', hash: '#diet-add-drawer' },
]

const GUIDE_WORKOUT_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '健身紀錄導覽', path: '/guide/workout' },
  {
    level: 2,
    text: '基礎頁面：搜尋、呈現方式與新增入口',
    path: '/guide/workout',
    hash: '#workout-basics',
  },
  { level: 2, text: '月視圖與當日紀錄', path: '/guide/workout', hash: '#workout-month' },
  {
    level: 2,
    text: '新增紀錄後：運動時間、完成與補登',
    path: '/guide/workout',
    hash: '#workout-add-summary',
  },
  {
    level: 2,
    text: '新增訓練動作（選單）',
    path: '/guide/workout',
    hash: '#workout-exercise-picker',
  },
  { level: 2, text: '動作內碼表與組休計時', path: '/guide/workout', hash: '#workout-set-timer' },
  { level: 2, text: '匯入過去健身紀錄', path: '/guide/workout', hash: '#workout-import' },
  {
    level: 2,
    text: '編輯模式：完整表單與單組調整',
    path: '/guide/workout',
    hash: '#workout-edit-mode',
  },
]

const GUIDE_BODY_METRIC_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '身體數據導覽', path: '/guide/body-metric' },
  {
    level: 2,
    text: '主畫面：日期、摘要、趨勢與新增',
    path: '/guide/body-metric',
    hash: '#body-metric-main',
  },
  {
    level: 2,
    text: '新增數據表單與 TDEE／BMR',
    path: '/guide/body-metric',
    hash: '#body-metric-add-form',
  },
]

const GUIDE_NOTE_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '筆記功能導覽', path: '/guide/note' },
  { level: 2, text: '筆記清單與入口', path: '/guide/note', hash: '#note-start' },
  { level: 2, text: '新增與編輯', path: '/guide/note', hash: '#note-edit' },
  { level: 2, text: '內文貼圖與檔案資源', path: '/guide/note', hash: '#note-images' },
  { level: 2, text: '目錄與長文瀏覽', path: '/guide/note', hash: '#note-toc' },
]

const GUIDE_FILE_SCROLL_TOC: BaseTocItem[] = [
  { level: 1, text: '檔案保存導覽', path: '/guide/file' },
  { level: 2, text: '模組定位與筆記連動', path: '/guide/file', hash: '#file-start' },
]

const GUIDE_SCROLL_TOC_BY_PATH: Record<string, BaseTocItem[]> = {
  '/guide': GUIDE_INTRO_SCROLL_TOC,
  '/guide/food-lib': GUIDE_FOOD_LIB_SCROLL_TOC,
  '/guide/exercise-lib': GUIDE_EXERCISE_LIB_SCROLL_TOC,
  '/guide/diet': GUIDE_DIET_SCROLL_TOC,
  '/guide/workout': GUIDE_WORKOUT_SCROLL_TOC,
  '/guide/body-metric': GUIDE_BODY_METRIC_SCROLL_TOC,
  '/guide/note': GUIDE_NOTE_SCROLL_TOC,
  '/guide/file': GUIDE_FILE_SCROLL_TOC,
}

export function getGuideScrollToc(path: string): BaseTocItem[] {
  const key = normalizeGuidePath(path)
  return GUIDE_SCROLL_TOC_BY_PATH[key] ?? GUIDE_INTRO_SCROLL_TOC
}
