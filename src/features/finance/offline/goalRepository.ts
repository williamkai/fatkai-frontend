/**
 * `finance_goal_mirror` 表的 CRUD——Local-Only 模式的財務目標資料。
 * current_amount／status 不是獨立儲存的真值，讀取時一律用 deriveDisplay() 從連結帳戶的
 * 即時餘額重新推導（見 linkedGoalSync.ts），這裡的 CRUD 只負責 status 的「最後手動寫入值」。
 */
import { offlineDb } from '@/offline/storage/db'
import { findByLocalId } from '@/offline/storage/localId'
import {
  createMirrorTableHelpers,
  type RevisionWriteOutcome,
} from '@/offline/mirror/createMirrorTableHelpers'
import { nextRevision } from '@/offline/mirror/mirrorRevision'

import { buildLinkedGoalSyncUpdate, type LinkedGoalSyncUpdate } from './linkedGoalSync'
import type {
  FinanceAccountMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceGoalSyncStatus,
  OfflineGoalInput,
} from './types'

const tableHelpers = createMirrorTableHelpers<FinanceGoalMirrorRecord, FinanceGoalSyncStatus>(
  offlineDb.financeGoalMirror,
  'synced',
)

/** 線上直送更新的版本憑證與回應寫回（見 offline/mirror/onlineMutation.ts） */
export const mirrorTable = tableHelpers

export async function listGoals(): Promise<FinanceGoalMirrorRecord[]> {
  return offlineDb.financeGoalMirror.toArray()
}

/** 畫面用的本機合成 id（見 localIdFromClientUuid）反查紀錄，走 clientUuid 主鍵索引 */
export async function getByLocalId(localId: number): Promise<FinanceGoalMirrorRecord | undefined> {
  return findByLocalId(offlineDb.financeGoalMirror, localId)
}

export async function getByClientUuid(
  clientUuid: string,
): Promise<FinanceGoalMirrorRecord | undefined> {
  return offlineDb.financeGoalMirror.get(clientUuid)
}

/** 比照後端 _assert_account_nature_is_asset／IDOR 防護：負債帳戶或已封存帳戶不可綁定目標 */
export function assertBindable(account: FinanceAccountMirrorRecord): void {
  if (account.isClosed) throw new Error('已封存的帳戶不可綁定財務目標')
  if (account.accountNature === 'liability')
    throw new Error('負債型帳戶（信用卡/貸款）不可綁定財務目標')
}

/** 比照後端 partial unique index `uq_finance_goal_non_archived_linked_account`：一帳戶最多一個未封存目標；
 *  索引條件含 `deleted_at IS NULL`，所以待同步刪除的目標不算佔用 */
export async function assertNoActiveGoalOnAccount(
  accountClientUuid: string,
  excludeClientUuid?: string,
): Promise<void> {
  const goals = await listGoals()
  const conflict = goals.some(
    (goal) =>
      goal.syncStatus !== 'pending_delete' &&
      goal.linkedAccountClientUuid === accountClientUuid &&
      (goal.status === 'active' || goal.status === 'completed') &&
      goal.clientUuid !== excludeClientUuid,
  )
  if (conflict) throw new Error('此帳戶已有未封存的財務目標，請先封存後再操作')
}

/**
 * 「帳戶唯一未封存目標」的檢查與寫入必須在同一個 Dexie rw transaction 內：IndexedDB 會把重疊的 rw
 * transaction 依序執行（跨分頁也成立），兩個分頁同時對同一帳戶建立目標時，第二個一定看得到第一個
 * 已寫入的列而被擋下，不會各自通過檢查後一起寫入。
 */
export function createGoalExclusively(input: OfflineGoalInput): Promise<FinanceGoalMirrorRecord> {
  return offlineDb.transaction('rw', offlineDb.financeGoalMirror, async () => {
    await assertNoActiveGoalOnAccount(input.linkedAccountClientUuid)
    return createGoal(input)
  })
}

/**
 * 更新目標時若會讓它重新佔用帳戶（換綁帳戶，或由 archived 改回 active／completed），
 * 同樣在同一個 transaction 內檢查唯一性再寫入。
 */
export function updateGoalExclusively(
  clientUuid: string,
  patch: GoalUpdatePatch,
): Promise<FinanceGoalMirrorRecord | null> {
  return offlineDb.transaction('rw', offlineDb.financeGoalMirror, async () => {
    const existing = await getByClientUuid(clientUuid)
    if (!existing) return null
    const nextAccount = patch.linkedAccountClientUuid ?? existing.linkedAccountClientUuid
    const nextStatus = patch.status ?? existing.status
    const reoccupies =
      patch.linkedAccountClientUuid !== undefined ||
      (existing.status === 'archived' && nextStatus !== 'archived')
    if (reoccupies && nextStatus !== 'archived') {
      await assertNoActiveGoalOnAccount(nextAccount, clientUuid)
    }
    return updateGoal(clientUuid, patch)
  })
}

/** 已經有 serverId（同步過）的欄位更新才標記 pending_update；還沒同步過就維持 pending_create，
 *  比照 body-metric/offline/mirrorRepository.ts 的 updateDraft 判斷邏輯。 */
function nextSyncStatus(existing: FinanceGoalMirrorRecord): FinanceGoalMirrorRecord['syncStatus'] {
  return existing.serverId == null ? 'pending_create' : 'pending_update'
}

export async function createGoal(input: OfflineGoalInput): Promise<FinanceGoalMirrorRecord> {
  const record: FinanceGoalMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    status: 'active',
    syncStatus: 'pending_create',
    localRevision: 1,
    ...input,
  }
  await offlineDb.financeGoalMirror.put(record)
  return record
}

export interface GoalUpdatePatch {
  name?: string
  targetAmount?: number
  linkedAccountClientUuid?: string
  targetDate?: string | null
  note?: string | null
  status?: FinanceGoalMirrorRecord['status']
}

export async function updateGoal(
  clientUuid: string,
  patch: GoalUpdatePatch,
): Promise<FinanceGoalMirrorRecord | null> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return null
  const updated: FinanceGoalMirrorRecord = {
    ...existing,
    name: patch.name ?? existing.name,
    targetAmount: patch.targetAmount ?? existing.targetAmount,
    linkedAccountClientUuid: patch.linkedAccountClientUuid ?? existing.linkedAccountClientUuid,
    targetDate: patch.targetDate !== undefined ? patch.targetDate : existing.targetDate,
    note: patch.note !== undefined ? patch.note : existing.note,
    status: patch.status ?? existing.status,
    syncStatus: nextSyncStatus(existing),
    localRevision: nextRevision(existing),
  }
  await offlineDb.financeGoalMirror.put(updated)
  return updated
}

export async function archiveGoal(clientUuid: string): Promise<FinanceGoalMirrorRecord | null> {
  return updateGoal(clientUuid, { status: 'archived' })
}

/** 從沒推送過（serverId 為 null）直接整列刪除；已經同步過的原地標記 pending_delete，
 *  等下次 push 時才真的呼叫 API 刪除——比照其他模組的 deleteDraft 判斷邏輯。 */
export async function deleteGoal(clientUuid: string): Promise<void> {
  const existing = await getByClientUuid(clientUuid)
  if (!existing) return
  if (existing.serverId == null) {
    await offlineDb.financeGoalMirror.delete(clientUuid)
    return
  }
  await offlineDb.financeGoalMirror.update(clientUuid, {
    syncStatus: 'pending_delete',
    localRevision: nextRevision(existing),
  })
}

export const listPending = tableHelpers.listPending

export const setStatus = tableHelpers.setStatus

/**
 * Push 成功後：原地把這筆標成 synced，帶入伺服器 id，不刪除——鏡像要永久留著。
 * 以送出當下的草稿做 compare-and-set：等待 API 期間使用者又編輯或刪除，只帶入 serverId，
 * 保留較新的本機內容與待送出狀態。
 */
export function markSyncedIfUnchanged(
  pushed: FinanceGoalMirrorRecord,
  serverId: number,
): Promise<RevisionWriteOutcome> {
  return tableHelpers.markSyncedIfRevisionUnchanged(
    pushed,
    { serverId },
    {
      idPatch: { serverId },
      supersededStatus: (current) =>
        current.syncStatus === 'pending_delete' ? 'pending_delete' : 'pending_update',
    },
  )
}

/** Pull sync／線上直送成功後直接映射寫入用：整列覆蓋 */
export const upsertFromServer = tableHelpers.upsertFromServer

export const removeRecord = tableHelpers.removeRecord

/** Pull sync 逐筆套用用：本機有未上傳的草稿時跳過覆寫／刪除，見 createMirrorTableHelpers.ts。 */
export const applyServerItem = tableHelpers.applyServerItem

/** 帳戶關閉時的 cascade：比照後端 CloseFinanceAccountUseCase 連動軟刪除掛在該帳戶下的未封存目標。
 *  重用 deleteGoal() 而非直接 delete()：已同步過的目標要標記 pending_delete 才會真的推送刪除到
 *  伺服器，否則下次 pull-sync 會把伺服器上還在的目標拉回本機。 */
export async function deleteGoalsLinkedToAccount(accountClientUuid: string): Promise<void> {
  const goals = await listGoals()
  const linked = goals.filter(
    (goal) => goal.linkedAccountClientUuid === accountClientUuid && goal.status !== 'archived',
  )
  await Promise.all(linked.map((goal) => deleteGoal(goal.clientUuid)))
}

/** 純讀取覆算，不寫回 Dexie（比照後端 _to_read 的 override-not-persist 語意） */
export function deriveDisplay(
  record: FinanceGoalMirrorRecord,
  linkedAccount: FinanceAccountMirrorRecord,
): LinkedGoalSyncUpdate {
  return buildLinkedGoalSyncUpdate(linkedAccount.currentBalance, record.targetAmount, record.status)
}
