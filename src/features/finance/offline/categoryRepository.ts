/**
 * `finance_category_mirror` 表的 CRUD——Local-Only 模式的分類資料。第一次使用時用內建的預設清單
 * 種子本機分類表（見 defaultCategories.ts 的說明：完全沒權限的裝置連系統分類 API 都打不到）。
 */
import { offlineDb } from '@/core/offline/db'

import { hasCategoryReference as hasBudgetCategoryReference } from './budgetRepository'
import { DEFAULT_CATEGORIES } from './defaultCategories'
import type { FinanceCategoryMirrorRecord, OfflineCategoryInput } from './types'

export async function ensureSeeded(): Promise<void> {
  const count = await offlineDb.financeCategoryMirror.count()
  if (count > 0) return
  const seeded: FinanceCategoryMirrorRecord[] = DEFAULT_CATEGORIES.map((input) => ({
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'local',
    ...input,
  }))
  await offlineDb.financeCategoryMirror.bulkPut(seeded)
}

export async function listCategories(): Promise<FinanceCategoryMirrorRecord[]> {
  await ensureSeeded()
  return offlineDb.financeCategoryMirror.toArray()
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceCategoryMirrorRecord | undefined> {
  return offlineDb.financeCategoryMirror.get(clientUuid)
}

export async function createCategory(
  input: OfflineCategoryInput,
): Promise<FinanceCategoryMirrorRecord> {
  const record: FinanceCategoryMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'local',
    ...input,
  }
  await offlineDb.financeCategoryMirror.put(record)
  return record
}

export async function updateCategory(
  clientUuid: string,
  patch: { name?: string; icon?: string | null; color?: string | null },
): Promise<FinanceCategoryMirrorRecord | null> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return null
  const updated: FinanceCategoryMirrorRecord = {
    ...existing,
    name: patch.name ?? existing.name,
    icon: patch.icon !== undefined ? patch.icon : existing.icon,
    color: patch.color !== undefined ? patch.color : existing.color,
  }
  await offlineDb.financeCategoryMirror.put(updated)
  return updated
}

/** 比照後端 has_delete_references：仍被交易或預算明細引用的分類不可刪除 */
export async function hasReferences(clientUuid: string): Promise<boolean> {
  const count = await offlineDb.financeTransactionMirror
    .filter((tx) => tx.categoryClientUuid === clientUuid)
    .count()
  if (count > 0) return true
  return hasBudgetCategoryReference(clientUuid)
}

export async function deleteCategory(clientUuid: string): Promise<void> {
  await offlineDb.financeCategoryMirror.delete(clientUuid)
}
