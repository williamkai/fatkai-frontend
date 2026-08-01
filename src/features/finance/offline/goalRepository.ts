/**
 * `finance_goal_mirror` 表的 CRUD——Local-Only 模式的財務目標資料。
 * current_amount／status 不是獨立儲存的真值，讀取時一律用 deriveDisplay() 從連結帳戶的
 * 即時餘額重新推導（見 linkedGoalSync.ts），這裡的 CRUD 只負責 status 的「最後手動寫入值」。
 */
import { offlineDb } from '@/core/offline/db'

import { buildLinkedGoalSyncUpdate, type LinkedGoalSyncUpdate } from './linkedGoalSync'
import type { FinanceAccountMirrorRecord, FinanceGoalMirrorRecord, OfflineGoalInput } from './types'

export async function listGoals(): Promise<FinanceGoalMirrorRecord[]> {
  return offlineDb.financeGoalMirror.toArray()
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

/** 比照後端 partial unique index `uq_finance_goal_non_archived_linked_account`：一帳戶最多一個未封存目標 */
export async function assertNoActiveGoalOnAccount(
  accountClientUuid: string,
  excludeClientUuid?: string,
): Promise<void> {
  const goals = await listGoals()
  const conflict = goals.some(
    (goal) =>
      goal.linkedAccountClientUuid === accountClientUuid &&
      (goal.status === 'active' || goal.status === 'completed') &&
      goal.clientUuid !== excludeClientUuid,
  )
  if (conflict) throw new Error('此帳戶已有未封存的財務目標，請先封存後再操作')
}

export async function createGoal(input: OfflineGoalInput): Promise<FinanceGoalMirrorRecord> {
  const record: FinanceGoalMirrorRecord = {
    clientUuid: crypto.randomUUID(),
    serverId: null,
    status: 'active',
    syncStatus: 'local',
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
  }
  await offlineDb.financeGoalMirror.put(updated)
  return updated
}

export async function archiveGoal(clientUuid: string): Promise<FinanceGoalMirrorRecord | null> {
  return updateGoal(clientUuid, { status: 'archived' })
}

export async function deleteGoal(clientUuid: string): Promise<void> {
  await offlineDb.financeGoalMirror.delete(clientUuid)
}

/** 帳戶關閉時的 cascade：比照後端 CloseFinanceAccountUseCase 連動軟刪除掛在該帳戶下的未封存目標 */
export async function deleteGoalsLinkedToAccount(accountClientUuid: string): Promise<void> {
  const goals = await listGoals()
  const linked = goals.filter((goal) => goal.linkedAccountClientUuid === accountClientUuid)
  await Promise.all(linked.map((goal) => offlineDb.financeGoalMirror.delete(goal.clientUuid)))
}

/** 純讀取覆算，不寫回 Dexie（比照後端 _to_read 的 override-not-persist 語意） */
export function deriveDisplay(
  record: FinanceGoalMirrorRecord,
  linkedAccount: FinanceAccountMirrorRecord,
): LinkedGoalSyncUpdate {
  return buildLinkedGoalSyncUpdate(linkedAccount.currentBalance, record.targetAmount, record.status)
}
