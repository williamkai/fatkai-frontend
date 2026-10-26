import type { NoteGuideType } from '@/features/note/types'

/** 導覽選單項目型別（Header、底部抽屜、首頁 hub 共用） */

/** 已過濾權限後的選單項目；權限條件只存在於 menuConfig.ts 的 MenuItemDef */
export interface MenuLeafItem {
  name: string
  path: string
  /** 有值時點擊先查後端導覽文章，沒有文章或讀取失敗才退回 path（寫死的頁面） */
  guideType?: NoteGuideType
  children?: undefined
  /** 未提供時使用 FALLBACK_NAV_ICON */
  icon?: string
  subtitle?: string
}

export interface MenuGroupItem {
  name: string
  path?: undefined
  children: MenuLeafItem[]
  /** 手機底部導覽的 tab 圖示 */
  icon?: string
  /** 抽屜底部是否顯示帳戶動作 */
  showAccountActions?: boolean
}

export type MenuItem = MenuLeafItem | MenuGroupItem
