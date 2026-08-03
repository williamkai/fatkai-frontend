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
  // 內建清單只是離線時的替代顯示，不是使用者建立的個人分類——標成 synced（而不是
  // pending_create）避免之後開啟同步時被 pushAllPendingCategories 誤推成新分類。
  return DEFAULT_CATEGORIES.map((input) => ({
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'synced',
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

/** 依伺服器 id 反查本地分類——供 Budget/Transaction 的 items 解析 category_id → clientUuid 用 */
export async function getByServerId(
  serverId: number,
): Promise<FinanceCategoryMirrorRecord | undefined> {
  return offlineDb.financeCategoryMirror.where('serverId').equals(serverId).first()
}

/** 已經有 serverId（同步過）的欄位更新才標記 pending_update；還沒同步過就維持 pending_create，
 *  比照 body-metric/offline/mirrorRepository.ts 的 updateDraft 判斷邏輯。 */
function nextSyncStatus(
  existing: FinanceCategoryMirrorRecord,
): FinanceCategoryMirrorRecord['syncStatus'] {
  return existing.serverId == null ? 'pending_create' : 'pending_update'
}

export async function createCategory(
  input: OfflineCategoryInput,
): Promise<FinanceCategoryMirrorRecord> {
  const record: FinanceCategoryMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'pending_create',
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
    syncStatus: nextSyncStatus(existing),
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

/** 從沒推送過（serverId 為 null）直接整列刪除；已經同步過的原地標記 pending_delete，
 *  等下次 push 時才真的呼叫 API 刪除——比照其他模組的 deleteDraft 判斷邏輯。 */
export async function deleteCategory(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  if (existing.serverId == null) {
    await offlineDb.financeCategoryMirror.delete(clientUuid)
    return
  }
  await offlineDb.financeCategoryMirror.update(clientUuid, { syncStatus: 'pending_delete' })
}

export async function listPending(): Promise<FinanceCategoryMirrorRecord[]> {
  return offlineDb.financeCategoryMirror.where('syncStatus').notEqual('synced').toArray()
}

export async function setStatus(
  clientUuid: string,
  syncStatus: FinanceCategoryMirrorRecord['syncStatus'],
): Promise<void> {
  await offlineDb.financeCategoryMirror.update(clientUuid, { syncStatus })
}

/** Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著 */
export async function markSynced(clientUuid: string, serverId: number): Promise<void> {
  await offlineDb.financeCategoryMirror.update(clientUuid, { serverId, syncStatus: 'synced' })
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
export async function upsertFromServer(record: FinanceCategoryMirrorRecord): Promise<void> {
  await offlineDb.financeCategoryMirror.put(record)
}

export async function removeRecord(clientUuid: string): Promise<void> {
  await offlineDb.financeCategoryMirror.delete(clientUuid)
}
