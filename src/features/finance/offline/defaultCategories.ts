/**
 * Local-Only 模式的預設分類種子清單。
 *
 * 為什麼不能像線上模式一樣抓伺服器的系統分類：`GET /v1/finance/categories/` 也是掛在
 * `require_module(FINANCE)` 底下——完全沒有 FINANCE 權限的裝置（`local_only_forced`，多數使用者的
 * 預設狀態）連讀取系統分類這種非隱私的公用清單都打不到，不是「不想同步」而是「打不到後端」。
 * 所以本機第一次使用時，改用這份內建在前端的預設清單種子本機分類表，全程零網路請求。
 */
import type { OfflineCategoryInput } from './types'

export const DEFAULT_EXPENSE_CATEGORIES: OfflineCategoryInput[] = [
  { name: '餐飲', categoryType: 'expense', icon: null, color: null },
  { name: '交通', categoryType: 'expense', icon: null, color: null },
  { name: '購物', categoryType: 'expense', icon: null, color: null },
  { name: '居住', categoryType: 'expense', icon: null, color: null },
  { name: '娛樂', categoryType: 'expense', icon: null, color: null },
  { name: '醫療', categoryType: 'expense', icon: null, color: null },
  { name: '教育', categoryType: 'expense', icon: null, color: null },
  { name: '其他支出', categoryType: 'expense', icon: null, color: null },
]

export const DEFAULT_INCOME_CATEGORIES: OfflineCategoryInput[] = [
  { name: '薪資', categoryType: 'income', icon: null, color: null },
  { name: '獎金', categoryType: 'income', icon: null, color: null },
  { name: '投資收益', categoryType: 'income', icon: null, color: null },
  { name: '其他收入', categoryType: 'income', icon: null, color: null },
]

export const DEFAULT_CATEGORIES: OfflineCategoryInput[] = [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...DEFAULT_INCOME_CATEGORIES,
]
