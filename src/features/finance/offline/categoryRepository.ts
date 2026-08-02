/**
 * `finance_category_mirror` 表的 CRUD——Local-Only 模式的分類資料。第一次使用時種子本機分類表：
 * 優先打 `financeCategoryAPI.listDefaults()`（不需要 FINANCE 模組權限，見 api/categories.ts）拿伺服器
 * 真正的系統分類（真正的 serverId／icon／color），失敗（真的離線）才退回 defaultCategories.ts 的內建清單。
 * 種到真正系統分類的好處：serverId 一開始就有值，之後真的開啟同步時 backfillPush.ts 會直接跳過、
 * 不會把這些系統分類當成新的個人分類重複推送。
 */
import { offlineDb } from '@/core/offline/db'
import { financeCategoryAPI } from '../api/categories'
import { hasCategoryReference as hasBudgetCategoryReference } from './budgetRepository'
import { DEFAULT_CATEGORIES } from './defaultCategories'
import type { FinanceCategoryMirrorRecord, OfflineCategoryInput } from './types'

async function buildSeedRecords(): Promise<FinanceCategoryMirrorRecord[]> {
  try {
    const res = await financeCategoryAPI.listDefaults()
    if (res.result && res.data && res.data.length > 0) {
      return res.data.map((item) => ({
        clientUuid: crypto.randomUUID(),
        serverId: item.id,
        isSystem: true,
        syncStatus: 'synced',
        name: item.name,
        categoryType: item.category_type,
        icon: item.icon,
        color: item.color,
      }))
    }
  } catch {
    // 真的離線，或伺服器暫時不可用：退回內建清單，全程零額外重試。
  }
  return DEFAULT_CATEGORIES.map((input) => ({
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'local',
    ...input,
  }))
}

export async function ensureSeeded(): Promise<void> {
  const count = await offlineDb.financeCategoryMirror.count()
  if (count > 0) return
  await offlineDb.financeCategoryMirror.bulkPut(await buildSeedRecords())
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
