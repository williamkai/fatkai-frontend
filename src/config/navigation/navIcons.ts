/**
 * 導覽項目圖示對照表：首頁 hub 卡片與底部導覽抽屜的卡片按鈕共用。
 * key 是 config/navigation/menuConfig.ts 的項目 name，值是 public/ 底下的圖片路徑。
 * 新增選單項目時記得在這裡補圖示，否則會落到 resolveNavIcon() 的通用備用圖。
 */
const ICON_BY_NAME: Record<string, string> = {
  分析總覽: '/images/analytics/datagovernance.png',
  飲食紀錄: '/images/diet/bento.png',
  健身紀錄: '/images/workout-log/WorkoutLog.png',
  體態紀錄: '/images/body-metric/obesity.png',
  食物資料庫: '/images/library/FoodLib.png',
  動作資料庫: '/images/library/ExerciseLib.png',
  我的筆記: '/images/note/note.png',
  記帳理財: '/images/finance/dashboard.png',
  使用指南: '/images/nav/adventure.png',
  公開文章: '/images/note/blogging.png',
  關於: '/images/nav/user-guide.png',
  聊天室: '/images/chat/chat.png',
  人生計算器: '/images/life-calculator/hourglass.png',
  約會邀請: '/images/date/date.png',
}

const SUBTITLE_BY_NAME: Record<string, string> = {
  食物資料庫: '瀏覽與建立食物',
  動作資料庫: '瀏覽與建立動作',
  我的筆記: '隨手記點什麼',
  分析總覽: '用數據看見改變',
}

/** 找不到對應時的通用備用圖（「更多」圖示），避免新增項目忘了補圖時出現破圖 */
const FALLBACK_NAV_ICON = '/images/nav/more.png'

/**
 * 依據功能名稱取得對應的 PNG 圖片路徑
 */
export function resolveNavIcon(name: string): string {
  return ICON_BY_NAME[name] ?? FALLBACK_NAV_ICON
}

export function resolveNavSubtitle(name: string): string {
  return SUBTITLE_BY_NAME[name] ?? ''
}
