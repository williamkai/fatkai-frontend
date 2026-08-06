/**
 * Local-Only 模式的預設分類種子清單——`categoryRepository.ts` 的 `ensureSeeded` 離線 fallback。
 *
 * 正常情況下第一次使用會打 `financeCategoryAPI.listDefaults()`（`GET /v1/finance/category-defaults/`，
 * 不需要 FINANCE 模組權限）拿伺服器真正的系統分類（含真正 serverId／icon／color）。這份清單只在
 * 那支請求失敗（真的離線、或伺服器暫時不可用）時當退路，所以特意寫得陽春——沒有 icon/color，
 * 也沒有真正的 serverId，純粹是「至少要有分類可以用」的最後防線，不是預設資料的正式來源。
 */
import type { OfflineCategoryInput } from './types'

/** 純離線 fallback 清單本來就沒有階層，統一扁平（無父分類）、排序權重 0。 */
const FLAT_SEED = { sortOrder: 0, parentServerId: null, parentClientUuid: null } as const

export const DEFAULT_EXPENSE_CATEGORIES: OfflineCategoryInput[] = [
  { name: '餐飲', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '交通', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '購物', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '居住', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '娛樂', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '醫療', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '教育', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
  { name: '其他支出', categoryType: 'expense', icon: null, color: null, ...FLAT_SEED },
]

export const DEFAULT_INCOME_CATEGORIES: OfflineCategoryInput[] = [
  { name: '薪資', categoryType: 'income', icon: null, color: null, ...FLAT_SEED },
  { name: '獎金', categoryType: 'income', icon: null, color: null, ...FLAT_SEED },
  { name: '投資收益', categoryType: 'income', icon: null, color: null, ...FLAT_SEED },
  { name: '其他收入', categoryType: 'income', icon: null, color: null, ...FLAT_SEED },
]

export const DEFAULT_CATEGORIES: OfflineCategoryInput[] = [
  ...DEFAULT_EXPENSE_CATEGORIES,
  ...DEFAULT_INCOME_CATEGORIES,
]
