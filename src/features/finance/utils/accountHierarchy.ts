import type { AccountItem, GoalItem } from '../types'

/** 可記帳／轉帳的帳戶（父帳與子帳皆可） */
export function filterBookableAccounts(accounts: AccountItem[]): AccountItem[] {
  return accounts.filter((a) => a.is_bookable !== false)
}

/** 可綁定財務目標的葉子帳戶（平鋪帳或子帳，不含有子帳的父帳容器） */
export function filterLeafAccounts(accounts: AccountItem[]): AccountItem[] {
  return accounts.filter((a) => a.is_bookable !== false && a.is_leaf === true)
}

/** 頂層帳戶（無 parent_id） */
export function filterRootAccounts(accounts: AccountItem[]): AccountItem[] {
  return accounts.filter((a) => a.parent_id == null)
}

/** 依 parent_id 取得子帳戶（完整 AccountItem） */
export function getChildAccounts(accounts: AccountItem[], parentId: number): AccountItem[] {
  return accounts.filter((a) => a.parent_id === parentId)
}

export interface AccountSelectOption {
  id: number
  label: string
  currency: string
}

/** 記帳／轉帳下拉：所有可記帳帳戶，子帳顯示「父帳 › 子帳」 */
export function buildBookableAccountOptions(accounts: AccountItem[]): AccountSelectOption[] {
  const accountById = new Map(accounts.map((a) => [a.id, a]))
  return filterBookableAccounts(accounts).map((acc) => {
    const parent = acc.parent_id != null ? accountById.get(acc.parent_id) : undefined
    const namePart = parent ? `${parent.name} › ${acc.name}` : acc.name
    const suffix = !acc.is_leaf ? '（含子帳）' : ''
    return {
      id: acc.id,
      label: `${namePart}${suffix} (${acc.currency})`,
      currency: acc.currency,
    }
  })
}

/** 已有 active/completed 目標的帳戶 ID（一帳一標；編輯時排除自身目標） */
export function getOccupiedGoalAccountIds(goals: GoalItem[], excludeGoalId?: number): Set<number> {
  const occupied = new Set<number>()
  for (const goal of goals) {
    if (goal.status !== 'active' && goal.status !== 'completed') continue
    if (excludeGoalId !== undefined && goal.id === excludeGoalId) continue
    occupied.add(goal.linked_account_id)
  }
  return occupied
}

/** 目標綁定下拉：葉子帳戶，排除已有未封存目標的帳戶 */
export function buildBindableGoalAccountOptions(
  accounts: AccountItem[],
  occupiedAccountIds: Set<number>,
): AccountSelectOption[] {
  return buildLeafAccountOptions(accounts).filter((opt) => !occupiedAccountIds.has(opt.id))
}

/** 目標綁定下拉：僅葉子帳戶 */
export function buildLeafAccountOptions(accounts: AccountItem[]): AccountSelectOption[] {
  const accountById = new Map(accounts.map((a) => [a.id, a]))
  return filterLeafAccounts(accounts).map((acc) => {
    const parent = acc.parent_id != null ? accountById.get(acc.parent_id) : undefined
    const namePart = parent ? `${parent.name} › ${acc.name}` : acc.name
    return {
      id: acc.id,
      label: `${namePart} (${acc.currency})`,
      currency: acc.currency,
    }
  })
}

/** 淨資產加總：頂層 family_balance，子帳不重複計 */
export function sumFamilyBalancesByNature(
  accounts: AccountItem[],
  nature: 'asset' | 'liability',
): number {
  return filterRootAccounts(accounts)
    .filter((a) => a.account_nature === nature)
    .reduce((sum, a) => sum + Number(a.family_balance), 0)
}

/** @deprecated 請改用 sumFamilyBalancesByNature */
export function sumLeafBalancesByNature(
  accounts: AccountItem[],
  nature: 'asset' | 'liability',
): number {
  return sumFamilyBalancesByNature(accounts, nature)
}
