/** 導覽選單項目型別（Header、底部抽屜、首頁 hub 共用） */
import type { SystemModuleCode } from '@/core/types'

export interface MenuLeafItem {
  name: string
  path: string
  children?: undefined
  requiredModule?: SystemModuleCode
  /** 須同時開通陣列內所有模組才顯示此選單項 */
  requiredModulesAll?: SystemModuleCode[]
}

export interface MenuGroupItem {
  name: string
  path?: undefined
  children: MenuLeafItem[]
}

export type MenuItem = MenuLeafItem | MenuGroupItem
