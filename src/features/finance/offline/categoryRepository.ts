/**
 * `finance_category_mirror` 表的 CRUD——Local-Only 模式的分類資料。第一次使用時種子本機分類表：
 * 優先打 `financeCategoryAPI.listDefaults()`（不需要 FINANCE 模組權限，見 api/categories.ts）拿伺服器
 * 真正的系統分類（真正的 serverId／icon／color），失敗（真的離線）才退回 defaultCategories.ts 的內建清單。
 * 種到真正系統分類的好處：serverId 一開始就有值，之後真的開啟同步時 backfillPush.ts 會直接跳過、
 * 不會把這些系統分類當成新的個人分類重複推送。
 */
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { offlineDb } from '@/offline/storage/db'
import { createMirrorTableHelpers } from '@/offline/mirror/createMirrorTableHelpers'
import { financeCategoryAPI } from '../api/categories'
import { hasCategoryReference as hasBudgetCategoryReference } from './budgetRepository'
import { DEFAULT_CATEGORIES } from './defaultCategories'
import type {
  FinanceCategoryMirrorRecord,
  FinanceCategorySyncStatus,
  OfflineCategoryInput,
} from './types'

const tableHelpers = createMirrorTableHelpers<
  FinanceCategoryMirrorRecord,
  FinanceCategorySyncStatus
>(offlineDb.financeCategoryMirror, 'synced')

/** 打 listDefaults() 拿伺服器真正的系統分類；失敗（真的離線、或伺服器暫時不可用）回傳 null。 */
async function fetchRealSystemCategories(): Promise<FinanceCategoryMirrorRecord[] | null> {
  try {
    const res = await financeCategoryAPI.listDefaults()
    if (!res.result || !res.data || res.data.length === 0) return null
    return res.data.map((item) => ({
      clientUuid: crypto.randomUUID(),
      serverId: item.id,
      isSystem: true,
      syncStatus: 'synced',
      name: item.name,
      categoryType: item.category_type,
      icon: item.icon,
      color: item.color,
      sortOrder: item.sort_order,
      parentServerId: item.parent_id,
      parentClientUuid: null,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    }))
  } catch {
    return null
  }
}

function buildFallbackSeedRecords(): FinanceCategoryMirrorRecord[] {
  const now = new Date().toISOString()
  // 內建清單只是離線時的替代顯示，不是使用者建立的個人分類——標成 synced（而不是
  // pending_create）避免之後開啟同步時被 pushAllPendingCategories 誤推成新分類。
  return DEFAULT_CATEGORIES.map((input) => ({
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'synced',
    createdAt: now,
    updatedAt: now,
    ...input,
  }))
}

/** 依伺服器 id 或本機草稿 clientUuid 反查父分類本身的完整記錄：parentServerId／parentClientUuid
 *  互斥（見 types.ts），任一個在 allRecords 裡還查不到對應記錄（例如父分類尚未同步下來）就回傳
 *  undefined，等父分類之後同步到本機時，下一次呼叫會自動解析成功。 */
export function findParentRecord(
  record: FinanceCategoryMirrorRecord,
  allRecords: FinanceCategoryMirrorRecord[],
): FinanceCategoryMirrorRecord | undefined {
  if (record.parentClientUuid) {
    return allRecords.find((r) => r.clientUuid === record.parentClientUuid)
  }
  if (record.parentServerId != null) {
    return allRecords.find((r) => r.serverId === record.parentServerId)
  }
  return undefined
}

/** 解析出父分類的「顯示用」合成 id：本機模式下 `.id` 永遠是 localIdFromClientUuid(clientUuid)
 *  （不管該筆是否已同步，見 mirrorToItem），所以 parent_id 必須解析回同一個合成 id 空間才能跟
 *  CategoryRow.vue 的分組比對得上。 */
export function resolveDisplayParentId(
  record: FinanceCategoryMirrorRecord,
  allRecords: FinanceCategoryMirrorRecord[],
): number | null {
  const parent = findParentRecord(record, allRecords)
  return parent ? localIdFromClientUuid(parent.clientUuid) : null
}

/** fallback 種子列的特徵：serverId 還沒派發、卻已經標成 synced——只有 buildFallbackSeedRecords()
 *  會產生這個組合，使用者真正手動新增的分類一律從 pending_create 起跳，不會撞到。 */
function isUnresolvedFallbackSeed(record: FinanceCategoryMirrorRecord): boolean {
  return record.serverId === null && record.syncStatus === 'synced'
}

/** 分類身分升級（fallback clientUuid → 真正系統分類 clientUuid）時，把已經指到舊 clientUuid 的
 *  交易／預算明細一併改指向新的，不然這些紀錄會憑空「斷鏈」變成找不到分類。 */
async function repointCategoryReferences(
  fromClientUuid: string,
  toClientUuid: string,
): Promise<void> {
  await offlineDb.financeTransactionMirror
    .filter((tx) => tx.categoryClientUuid === fromClientUuid)
    .modify({ categoryClientUuid: toClientUuid })

  const budgets = await offlineDb.financeBudgetMirror.toArray()
  for (const budget of budgets) {
    if (!budget.items.some((item) => item.categoryClientUuid === fromClientUuid)) continue
    const items = budget.items.map((item) =>
      item.categoryClientUuid === fromClientUuid
        ? { ...item, categoryClientUuid: toClientUuid }
        : item,
    )
    await offlineDb.financeBudgetMirror.put({ ...budget, items })
  }
}

/** 把還卡在 fallback 內建清單（第一次 listDefaults() 失敗留下的退路）升級成伺服器真正的系統分類：
 *  名稱／類型對得上的，把交易／預算的參照改指向新分類再刪掉舊列；對不上的（使用者可能已經把
 *  fallback 分類改過名字）就保留、但轉成待推送的個人自訂分類，不讓資料憑空消失。 */
async function upgradeFallbackSeed(realCategories: FinanceCategoryMirrorRecord[]): Promise<void> {
  const existing = await offlineDb.financeCategoryMirror.toArray()
  const fallbackRows = existing.filter(isUnresolvedFallbackSeed)

  const realByKey = new Map(realCategories.map((c) => [`${c.categoryType}:${c.name}`, c]))
  for (const fallback of fallbackRows) {
    const match = realByKey.get(`${fallback.categoryType}:${fallback.name}`)
    if (match) {
      await repointCategoryReferences(fallback.clientUuid, match.clientUuid)
      await offlineDb.financeCategoryMirror.delete(fallback.clientUuid)
    } else {
      await offlineDb.financeCategoryMirror.update(fallback.clientUuid, {
        syncStatus: 'pending_create',
      })
    }
  }
  await offlineDb.financeCategoryMirror.bulkPut(realCategories)
}

export async function ensureSeeded(): Promise<void> {
  const existing = await offlineDb.financeCategoryMirror.toArray()

  if (existing.length === 0) {
    const real = await fetchRealSystemCategories()
    await offlineDb.financeCategoryMirror.bulkPut(real ?? buildFallbackSeedRecords())
    return
  }

  // 已經有真正的系統分類（isSystem 一定隨伺服器資料來、serverId 非 null）：不用重試。
  if (existing.some((c) => c.isSystem)) return

  // 卡在 fallback 內建清單（上一次 listDefaults() 失敗過）：每次進分類頁都重試一次，
  // 成功就升級、失敗（真的還在離線）就靜默沿用現有 fallback，下次呼叫再試。
  const real = await fetchRealSystemCategories()
  if (real) await upgradeFallbackSeed(real)
}

export async function listCategories(): Promise<FinanceCategoryMirrorRecord[]> {
  await ensureSeeded()
  return offlineDb.financeCategoryMirror.toArray()
}

/** 系統分類是不是已經種好——供 pullSync.ts 判斷能不能修復「分類還沒種好前就同步過的
 *  交易／預算」參照斷鏈用，不觸發 ensureSeeded()（呼叫端自己會先呼叫）。 */
export async function hasSystemCategories(): Promise<boolean> {
  const categories = await offlineDb.financeCategoryMirror.toArray()
  return categories.some((c) => c.isSystem)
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
  const now = new Date().toISOString()
  const record: FinanceCategoryMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    isSystem: false,
    syncStatus: 'pending_create',
    createdAt: now,
    updatedAt: now,
    ...input,
  }
  await offlineDb.financeCategoryMirror.put(record)
  return record
}

export async function updateCategory(
  clientUuid: string,
  patch: { name?: string; icon?: string | null; color?: string | null; sortOrder?: number },
): Promise<FinanceCategoryMirrorRecord | null> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return null
  const updated: FinanceCategoryMirrorRecord = {
    ...existing,
    name: patch.name ?? existing.name,
    icon: patch.icon !== undefined ? patch.icon : existing.icon,
    color: patch.color !== undefined ? patch.color : existing.color,
    sortOrder: patch.sortOrder ?? existing.sortOrder,
    syncStatus: nextSyncStatus(existing),
    updatedAt: new Date().toISOString(),
  }
  await offlineDb.financeCategoryMirror.put(updated)
  return updated
}

/** 比照後端 has_delete_references：底下還有子分類、或仍被交易或預算明細引用的分類不可刪除。交易要排除 pending_delete
 *  （本機模式的軟刪除，見 transactionRepository.ts::deleteTransaction）——比照後端這次修過的同一個
 *  bug：曾經沒排除已刪除的交易，導致刪光引用某分類的交易後，分類仍被誤判成「still referenced」
 *  永遠刪不掉。budget item 沒有軟刪除機制，不用比照處理。 */
export async function hasReferences(clientUuid: string): Promise<boolean> {
  const self = await getByClientUuid(clientUuid)
  const childCount = await offlineDb.financeCategoryMirror
    .filter(
      (c) =>
        c.syncStatus !== 'pending_delete' &&
        (c.parentClientUuid === clientUuid ||
          (self?.serverId != null && c.parentServerId === self.serverId)),
    )
    .count()
  if (childCount > 0) return true
  const count = await offlineDb.financeTransactionMirror
    .filter((tx) => tx.categoryClientUuid === clientUuid && tx.syncStatus !== 'pending_delete')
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

export const listPending = tableHelpers.listPending

export const setStatus = tableHelpers.setStatus

/** Push 成功後：原地把這筆標成 synced，帶入伺服器權威值（含解析後的 parentServerId，清空
 *  parentClientUuid），不刪除——鏡像要永久留著 */
export async function markSynced(
  clientUuid: string,
  server: {
    serverId: number
    sortOrder: number
    parentServerId: number | null
    createdAt: string
    updatedAt: string
  },
): Promise<void> {
  await offlineDb.financeCategoryMirror.update(clientUuid, {
    serverId: server.serverId,
    sortOrder: server.sortOrder,
    parentServerId: server.parentServerId,
    parentClientUuid: null,
    createdAt: server.createdAt,
    updatedAt: server.updatedAt,
    syncStatus: 'synced',
  })
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
export const upsertFromServer = tableHelpers.upsertFromServer

export const removeRecord = tableHelpers.removeRecord

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem
