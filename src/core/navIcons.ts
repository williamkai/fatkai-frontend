/**
 * 導覽項目圖示對照表：首頁 hub 卡片與底部導覽抽屜的卡片按鈕共用。
 * 現已改用 PNG 圖片路徑。public/images/body-metric/obesity.png
 */
const ICON_BY_NAME: Record<string, string> = {
  首頁: '/images/nav/home.png',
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

/**
 * 依據功能名稱取得對應的 PNG 圖片路徑
 */
export function resolveNavIcon(name: string): string {
  return ICON_BY_NAME[name] ?? '/images/nav/default.png'
}

export function resolveNavSubtitle(name: string): string {
  return SUBTITLE_BY_NAME[name] ?? ''
}
