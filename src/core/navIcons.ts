import type { Component } from 'vue'
import IconHouse from '~icons/ep/house'
import IconCalendar from '~icons/ep/calendar'
import IconGrid from '~icons/ep/grid'
import IconEditPen from '~icons/ep/edit-pen'
import IconWallet from '~icons/ep/wallet'
import IconList from '~icons/ep/list'
import IconTimer from '~icons/ep/timer'
import IconView from '~icons/ep/view'
import IconReading from '~icons/ep/reading'
import IconInfoFilled from '~icons/ep/info-filled'
import IconLink from '~icons/ep/link'

/**
 * 導覽項目圖示對照表：首頁 hub 卡片與底部導覽抽屜的卡片按鈕共用。
 * 目前用 icon，之後若改用圖片路徑，這裡是唯一要換的地方
 * （換成 resolveNavImage(name): string | null 之類）。
 */
const ICON_BY_NAME: Record<string, Component> = {
  首頁: IconHouse,
  分析總覽: IconList,
  飲食紀錄: IconCalendar,
  健身紀錄: IconTimer,
  體態紀錄: IconView,
  食物資料庫: IconGrid,
  動作資料庫: IconGrid,
  我的筆記: IconEditPen,
  記帳理財: IconWallet,
  使用指南: IconReading,
  公開文章: IconReading,
  關於: IconInfoFilled,
}

const SUBTITLE_BY_NAME: Record<string, string> = {
  飲食紀錄: '記錄三餐與熱量',
  健身紀錄: '記錄訓練與消耗',
  體態紀錄: '追蹤體重與身形',
  食物資料庫: '瀏覽與建立食物',
  動作資料庫: '瀏覽與建立動作',
  我的筆記: '隨手記點什麼',
  記帳理財: '收支一覽',
  分析總覽: '看數據看見改變',
}

export function resolveNavIcon(name: string): Component {
  return ICON_BY_NAME[name] ?? IconLink
}

export function resolveNavSubtitle(name: string): string {
  return SUBTITLE_BY_NAME[name] ?? ''
}
