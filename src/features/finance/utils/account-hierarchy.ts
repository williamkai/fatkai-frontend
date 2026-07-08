import type { AccountItem } from '../types'

/** 可記帳／綁定目標的帳戶（父帳與子帳皆可） */
export function filterBookableAccounts(accounts: AccountItem[]): AccountItem[] {
  return accounts.filter((a) => a.is_bookable !== false)
}

/** @deprecated 請改用 filterBookableAccounts */
export function filterLeafAccounts(accounts: AccountItem[]): AccountItem[] {
  return filterBookableAccounts(accounts)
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

/** 記帳／目標下拉：所有可記帳帳戶，子帳顯示「父帳 › 子帳」 */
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

/** @deprecated 請改用 buildBookableAccountOptions */
export function buildLeafAccountOptions(accounts: AccountItem[]): AccountSelectOption[] {
  return buildBookableAccountOptions(accounts)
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
