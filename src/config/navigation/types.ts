/** 導覽選單項目型別（Header、底部抽屜、首頁 hub 共用） */

/** 已過濾權限後的選單項目；權限條件只存在於 menuConfig.ts 的 MenuItemDef */
export interface MenuLeafItem {
  name: string
  path: string
  children?: undefined
  /** 未提供時使用 FALLBACK_NAV_ICON */
  icon?: string
  subtitle?: string
}

export interface MenuGroupItem {
  name: string
  path?: undefined
  children: MenuLeafItem[]
}

export type MenuItem = MenuLeafItem | MenuGroupItem
