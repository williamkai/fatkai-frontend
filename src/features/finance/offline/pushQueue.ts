/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useFinanceAccountSync`／
 * `useFinanceCategorySync`／`useFinanceBudgetSync`／`useFinanceGoalSync`／
 * `useFinanceTransactionSync` 使用，也供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，
 * 不需要另外掛載一個 composable 實例。Account／Category／Budget／Goal／Transaction 五個子項目
 * 全部接上這套逐筆待送出佇列模型。
 */
import { AppError, isServerUnreachable } from '@/core/http/errors'
import { resolveServerIdByClientUuid } from '@/offline/sync/resolveServerIdByClientUuid'

import {
  financeAccountAPI,
  financeBudgetAPI,
  financeCategoryAPI,
  financeGoalAPI,
  financeTransactionAPI,
} from '../api'
import type { BudgetItemCreate, CategoryItem, CreditCardSettingsCreate } from '../types'
import {
  getByClientUuid as getAccountByClientUuid,
  listPending,
  listPendingClosures,
  markCreatedPendingClose,
  markSyncedIfUnchanged,
  setStatus,
} from './accountRepository'
import {
  getByClientUuid as getCategoryByClientUuid,
  listPending as listPendingCategories,
  markSyncedIfUnchanged as markCategorySyncedIfUnchanged,
  removeRecord as removeCategoryRecord,
  setStatus as setCategoryStatus,
} from './categoryRepository'
import {
  listPending as listPendingBudgets,
  markSyncedIfUnchanged as markBudgetSyncedIfUnchanged,
  removeRecord as removeBudgetRecord,
  setStatus as setBudgetStatus,
} from './budgetRepository'
import {
  listPending as listPendingGoals,
  markSyncedIfUnchanged as markGoalSyncedIfUnchanged,
  removeRecord as removeGoalRecord,
  setStatus as setGoalStatus,
} from './goalRepository'
import {
  listPending as listPendingTransactions,
  markSyncedIfUnchanged as markTransactionSyncedIfUnchanged,
  removeRecord as removeTransactionRecord,
  setStatus as setTransactionStatus,
} from './transactionRepository'
import type {
  FinanceAccountMirrorRecord,
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceTransactionMirrorRecord,
} from './types'

/**
 * 批次推送結果：networkDown＝曾連不上伺服器而中止；undelivered＝被伺服器拒絕或被擋下（skip／blocked）
 * 而未送達的筆數。兩者都要回報給呼叫端，否則「全部同步成功」的提示會與實際狀態不符。
 */
export interface FinancePushBatch {
  networkDown: boolean
  undelivered: number
}

export type AccountPushOutcome = 'ok' | 'skip' | 'network-down'

function toCreditCardSettingsPayload(
  settings: FinanceAccountMirrorRecord['creditCardSettings'],
): CreditCardSettingsCreate | undefined {
  if (!settings) return undefined
  return {
    credit_limit: settings.creditLimit != null ? String(settings.creditLimit) : null,
    billing_day: settings.billingDay,
    payment_due_day: settings.paymentDueDay,
  }
}

export async function pushAccountDraft(
  draft: FinanceAccountMirrorRecord,
): Promise<AccountPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const res = await financeAccountAPI.create({
        name: draft.name,
        account_type: draft.accountType,
        account_nature: draft.accountNature,
        currency: draft.currency,
        initial_balance: String(draft.initialBalance),
        note: draft.note ?? undefined,
        credit_card_settings: toCreditCardSettingsPayload(draft.creditCardSettings),
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      if (draft.pendingClosedAction === 'close') {
        await markCreatedPendingClose(draft.clientUuid, res.data.id)
      } else {
        await markSyncedIfUnchanged(draft, res.data.id)
      }
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const serverId = draft.serverId
      const patchFields = (): ReturnType<typeof financeAccountAPI.update> =>
        financeAccountAPI.update(serverId, {
          name: draft.name,
          note: draft.note ?? undefined,
          credit_card_settings: toCreditCardSettingsPayload(draft.creditCardSettings) ?? null,
        })

      if (draft.pendingClosedAction === 'close') {
        // 封存前先把其他欄位異動送出（封存後的帳戶不能再 PATCH）；404 代表已在其他裝置封存，
        // 不影響接下來的 /close。真正的 /close 等交易等依賴推完才送，見 pushPendingAccountClosures。
        try {
          await patchFields()
        } catch (error) {
          if (!(error instanceof AppError && error.status === 404)) throw error
        }
        return 'ok'
      }

      if (draft.pendingClosedAction === 'reactivate') {
        // 409 可能是「帳戶目前未封存」（其他裝置已重新啟用）或名稱衝突：先照常 PATCH，
        // 若帳戶其實還是封存狀態，PATCH 會回 404，交給下面的 catch 標成 blocked。
        try {
          await financeAccountAPI.reactivate(serverId)
        } catch (error) {
          if (!(error instanceof AppError && error.status === 409)) throw error
        }
      }

      const res = await patchFields()
      if (!res.result || !res.data) return 'skip'
      await markSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (isServerUnreachable(error)) return 'network-down'
    if (
      error instanceof AppError &&
      error.status === 404 &&
      draft.pendingClosedAction === 'reactivate'
    ) {
      // 重新啟用失敗（例如名稱已被其他帳戶使用）：需要使用者處理，標成 blocked 讓 retryBlocked 重試
      await setStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    // 409：帳戶名稱與其他未封存帳戶重複（reactivate 的 409 已在上方吞掉），需使用者改名，標成 blocked
    if (
      error instanceof AppError &&
      (error.status === 400 || error.status === 403 || error.status === 409 || error.status === 422)
    ) {
      await setStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/**
 * 逐筆隔離推送：單筆未預期錯誤（409／確定性 5xx 等）不擋住後面的草稿，該筆維持 pending；
 * 迴圈結束後才 rethrow 第一個錯誤，讓呼叫端照舊記錄。斷線則整批中止並回傳 networkDown（不 rethrow 先前錯誤）。
 * 與 diet-log 的 pushAllPendingDietLogs 同一套語意。
 */
async function pushDraftsIsolated<T>(
  pending: T[],
  push: (draft: T) => Promise<'ok' | 'skip' | 'network-down'>,
): Promise<FinancePushBatch> {
  let undelivered = 0
  let firstError: unknown
  for (const draft of pending) {
    try {
      const outcome = await push(draft)
      if (outcome === 'network-down') {
        // 斷線訊號優先：先前的單筆錯誤只記錄，不 rethrow 蓋掉 networkDown，
        // 否則呼叫端（syncOrchestrator）不會 markServerUnavailable
        if (firstError !== undefined) {
          console.warn('[financePushQueue] 斷線前已有單筆推送錯誤', firstError)
        }
        return { networkDown: true, undelivered }
      }
      if (outcome === 'skip') undelivered += 1
    } catch (error) {
      // 該筆維持 pending，視為未送達
      firstError ??= error
      undelivered += 1
    }
  }
  if (firstError !== undefined) throw firstError
  return { networkDown: false, undelivered }
}

/** 依序推送所有待送出的帳戶草稿；遇到斷線就整批中止，其餘留給下次同步重試。回傳是否曾遇到斷線，
 *  供呼叫端判斷要不要跳過緊接著注定失敗的 pull。 */
export async function pushAllPendingAccounts(): Promise<FinancePushBatch> {
  const pending = await listPending()
  return pushDraftsIsolated(pending, pushAccountDraft)
}

/** 送出本機封存：後端 /close 之後帳戶不能再記帳，所以排在交易之後（見 pushAllPendingFinance）。
 *  404 代表已在其他裝置封存，視為完成；後端擋下的封存（例如仍有子帳戶）需要使用者處理，標成 blocked。 */
export async function pushPendingAccountClosures(): Promise<FinancePushBatch> {
  const pending = await listPendingClosures()
  let undelivered = 0
  for (const draft of pending) {
    try {
      await financeAccountAPI.close(draft.serverId, {})
    } catch (error) {
      if (isServerUnreachable(error)) return { networkDown: true, undelivered }
      // 只把資料／業務或權限錯誤標成 blocked；401、429、500 等系統錯誤留待重試並中止佇列。
      if (
        error instanceof AppError &&
        (error.status === 400 ||
          error.status === 403 ||
          error.status === 409 ||
          error.status === 422)
      ) {
        await setStatus(draft.clientUuid, 'blocked')
        undelivered += 1
        continue
      }
      if (!(error instanceof AppError && error.status === 404)) throw error
    }
    await markSyncedIfUnchanged(draft, draft.serverId)
  }
  return { networkDown: false, undelivered }
}

export type CategoryPushOutcome = 'ok' | 'skip' | 'network-down'

export async function pushCategoryDraft(
  draft: FinanceCategoryMirrorRecord,
): Promise<CategoryPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      let parentId: number | undefined
      if (draft.parentClientUuid) {
        const resolved = await resolveCategoryServerId(draft.parentClientUuid)
        if (resolved == null) return 'skip'
        parentId = resolved
      } else if (draft.parentServerId != null) {
        parentId = draft.parentServerId
      }
      const res = await financeCategoryAPI.create({
        name: draft.name,
        category_type: draft.categoryType,
        icon: draft.icon ?? undefined,
        color: draft.color ?? undefined,
        sort_order: draft.sortOrder,
        parent_id: parentId,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      await markCategorySyncedIfUnchanged(draft, {
        serverId: res.data.id,
        sortOrder: res.data.sort_order,
        parentServerId: res.data.parent_id,
        createdAt: res.data.created_at,
        updatedAt: res.data.updated_at,
      })
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const res = await financeCategoryAPI.update(draft.serverId, {
        name: draft.name,
        icon: draft.icon,
        color: draft.color === null ? null : (draft.color ?? undefined),
        sort_order: draft.sortOrder,
      })
      if (!res.result || !res.data) return 'skip'
      await markCategorySyncedIfUnchanged(draft, {
        serverId: res.data.id,
        sortOrder: res.data.sort_order,
        parentServerId: res.data.parent_id,
        createdAt: res.data.created_at,
        updatedAt: res.data.updated_at,
      })
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeCategoryRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await financeCategoryAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeCategoryRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      // pending_update/pending_delete 打到已被其他裝置刪除的分類：視為成功，不當錯誤處理
      await removeCategoryRecord(draft.clientUuid)
      return 'ok'
    }
    if (isServerUnreachable(error)) return 'network-down'
    // 建立撞到同層同名的既有分類（409）：本機草稿與伺服器分類是同一個分類，直接合併，不要卡成 blocked
    if (
      error instanceof AppError &&
      error.status === 409 &&
      draft.syncStatus === 'pending_create' &&
      (await mergeIntoExistingCategory(draft))
    ) {
      return 'ok'
    }
    // 草稿資料錯誤只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
    if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
      if (draft.syncStatus !== 'pending_delete') {
        await setCategoryStatus(draft.clientUuid, 'blocked')
      }
      return 'skip'
    }
    if (
      error instanceof AppError &&
      (error.status === 403 || error.status === 404 || error.status === 409)
    ) {
      // 403：權限不足；404（只會落在 pending_create，見上面的 update/delete 已提早處理）：
      // 參照的父分類已被其他裝置刪除；409：仍被交易/預算引用（刪除時）或名稱衝突（建立/更新時）——
      // 都需要使用者手動處理，先標成 blocked 讓 retryBlocked 之後重試。
      await setCategoryStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/** 依序推送待送出的分類新增／修改；遇到斷線就整批中止，其餘留給下次同步重試。
 *  刪除另外由 pushPendingCategoryDeletions 處理：分類被交易／預算引用時後端會回 409，
 *  要等那些交易／預算的刪除先送出才行。 */
export async function pushAllPendingCategories(): Promise<FinancePushBatch> {
  const pending = (await listPendingCategories()).filter(
    (draft) => draft.syncStatus !== 'pending_delete',
  )
  return pushDraftsIsolated(pending, pushCategoryDraft)
}

/**
 * 建立分類撞到同層同名的 409 時，找出伺服器上的既有自訂分類並把本機草稿併入。
 * 後端 409 不帶既有分類 id，因此以名稱＋類型＋父層在分類清單中比對（與回填 backfillPush 相同的鍵）。
 * 找不到、父分類尚未同步或清單讀取失敗時回傳 false，由呼叫端維持原本的 blocked 處理。
 */
async function mergeIntoExistingCategory(draft: FinanceCategoryMirrorRecord): Promise<boolean> {
  let parentServerId: number | null = draft.parentServerId ?? null
  if (draft.parentClientUuid) {
    const parent = await getCategoryByClientUuid(draft.parentClientUuid)
    if (parent?.serverId == null) return false
    parentServerId = parent.serverId
  }
  let existing: CategoryItem | undefined
  try {
    const res = await financeCategoryAPI.listAll()
    existing = res.data?.items.find(
      (item) =>
        !item.is_system &&
        item.category_type === draft.categoryType &&
        item.name === draft.name &&
        (item.parent_id ?? null) === parentServerId,
    )
  } catch {
    return false
  }
  if (!existing) return false
  await markCategorySyncedIfUnchanged(draft, {
    serverId: existing.id,
    sortOrder: existing.sort_order,
    parentServerId: existing.parent_id,
    createdAt: existing.created_at,
    updatedAt: existing.updated_at,
  })
  return true
}

/** 送出分類刪除，排在預算與交易之後（見 pushAllPendingFinance）。 */
export async function pushPendingCategoryDeletions(): Promise<FinancePushBatch> {
  const pending = (await listPendingCategories()).filter(
    (draft) => draft.syncStatus === 'pending_delete',
  )
  return pushDraftsIsolated(pending, pushCategoryDraft)
}

/**
 * 確保某筆本地分類已經有 serverId：已經有就直接回傳；還沒有（尚未推送過）就立刻同步推送一次，
 * 成功才回傳新 id。供 Budget/Transaction 的 items 解析 category_id 用，比照
 * food-library/offline/pushQueue.ts::resolveFoodServerId 的兩階段解析設計。
 */
export const resolveCategoryServerId = (clientUuid: string): Promise<number | null> =>
  resolveServerIdByClientUuid(clientUuid, getCategoryByClientUuid, pushCategoryDraft)

/**
 * pending_update/pending_delete 遇 404 的處理。後端 update 的 404 也可能是「引用的分類／帳戶不存在」，
 * 不一定代表資源本身被刪：pending_delete 的 404 意圖已達成直接移除；pending_update 先用 GET-by-id
 * 確認資源是否還在——不在才移除，還在就標 blocked 保留本機編輯，讓使用者重選引用。
 */
async function resolveWriteNotFound(
  draft: { clientUuid: string; serverId: number | null; syncStatus: string },
  fetchExisting: (serverId: number) => Promise<{ result?: boolean }>,
  removeRecord: (clientUuid: string) => Promise<unknown>,
  markBlocked: (clientUuid: string) => Promise<unknown>,
): Promise<'ok' | 'skip' | 'network-down'> {
  if (draft.syncStatus === 'pending_update' && draft.serverId != null) {
    try {
      await fetchExisting(draft.serverId)
      await markBlocked(draft.clientUuid)
      return 'skip'
    } catch (probeError) {
      if (isServerUnreachable(probeError)) return 'network-down'
      if (!(probeError instanceof AppError && probeError.status === 404)) throw probeError
    }
  }
  await removeRecord(draft.clientUuid)
  return 'ok'
}

export type BudgetPushOutcome = 'ok' | 'skip' | 'network-down'

/** items 逐筆解析 categoryClientUuid → 真正的伺服器 category_id；任何一筆解析失敗就整包放棄
 *  這次 push（budget+items 是不可切分單位），留給下次同步重試。 */
async function resolveBudgetItems(
  draft: FinanceBudgetMirrorRecord,
): Promise<BudgetItemCreate[] | null> {
  const resolved: BudgetItemCreate[] = []
  for (const item of draft.items) {
    const categoryId = await resolveCategoryServerId(item.categoryClientUuid)
    if (categoryId == null) return null
    resolved.push({ category_id: categoryId, limit_amount: String(item.limitAmount) })
  }
  return resolved
}

export async function pushBudgetDraft(
  draft: FinanceBudgetMirrorRecord,
): Promise<BudgetPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const items = await resolveBudgetItems(draft)
      if (items == null) return 'skip'
      const res = await financeBudgetAPI.create({
        name: draft.name,
        period_type: draft.periodType,
        billing_start_day: draft.billingStartDay,
        total_limit_amount:
          draft.totalLimitAmount != null ? String(draft.totalLimitAmount) : undefined,
        is_active: draft.isActive,
        items,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      await markBudgetSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const items = await resolveBudgetItems(draft)
      if (items == null) return 'skip'
      const res = await financeBudgetAPI.update(draft.serverId, {
        name: draft.name,
        billing_start_day: draft.billingStartDay,
        total_limit_amount: draft.totalLimitAmount != null ? String(draft.totalLimitAmount) : null,
        is_active: draft.isActive,
        items,
      })
      if (!res.result || !res.data) return 'skip'
      await markBudgetSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeBudgetRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await financeBudgetAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeBudgetRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      // pending_update/pending_delete 打到已被其他裝置刪除的預算：視為成功，不當錯誤處理
      // （pending_update 的 404 可能是引用的分類／帳戶不存在，需先確認本體是否還在）
      return resolveWriteNotFound(
        draft,
        (id) => financeBudgetAPI.getById(id),
        removeBudgetRecord,
        (uuid) => setBudgetStatus(uuid, 'blocked'),
      )
    }
    if (isServerUnreachable(error)) return 'network-down'
    // 草稿資料錯誤只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
    if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
      if (draft.syncStatus !== 'pending_delete') {
        await setBudgetStatus(draft.clientUuid, 'blocked')
      }
      return 'skip'
    }
    if (error instanceof AppError && (error.status === 403 || error.status === 404)) {
      // 403：權限不足；404（只會落在 pending_create，見上面的 update/delete 已提早處理）：
      // items 參照的分類已被其他裝置刪除——都需要使用者手動處理，先標成 blocked 讓 retryBlocked
      // 之後重試。
      await setBudgetStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/** 依序推送所有待送出的預算草稿；遇到斷線就整批中止，其餘留給下次同步重試。 */
export async function pushAllPendingBudgets(): Promise<FinancePushBatch> {
  const pending = await listPendingBudgets()
  return pushDraftsIsolated(pending, pushBudgetDraft)
}

/**
 * 確保某筆本地帳戶已經有 serverId：已經有就直接回傳；還沒有（尚未推送過）就立刻同步推送一次，
 * 成功才回傳新 id。供 Goal 的 linked_account_id 解析用，比照 resolveCategoryServerId。
 */
export const resolveAccountServerId = (clientUuid: string): Promise<number | null> =>
  resolveServerIdByClientUuid(clientUuid, getAccountByClientUuid, pushAccountDraft)

export type GoalPushOutcome = 'ok' | 'skip' | 'network-down'

export async function pushGoalDraft(draft: FinanceGoalMirrorRecord): Promise<GoalPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const linkedAccountId = await resolveAccountServerId(draft.linkedAccountClientUuid)
      if (linkedAccountId == null) return 'skip'
      const res = await financeGoalAPI.create({
        name: draft.name,
        target_amount: String(draft.targetAmount),
        linked_account_id: linkedAccountId,
        target_date: draft.targetDate ?? undefined,
        note: draft.note ?? undefined,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      // GoalCreate 沒有 status 欄位，新建一律是 active；本機已封存的目標必須補一次 PATCH，
      // 否則會被悄悄復活。補 PATCH 未成功就不標成已同步，下次重送（create 以 client_uuid 冪等）
      // 會拿到同一筆目標並再補一次。
      if (draft.status === 'archived') {
        const archiveRes = await financeGoalAPI.update(res.data.id, { status: 'archived' })
        if (!archiveRes.result) return 'skip'
      }
      await markGoalSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      const linkedAccountId = await resolveAccountServerId(draft.linkedAccountClientUuid)
      if (linkedAccountId == null) return 'skip'
      const res = await financeGoalAPI.update(draft.serverId, {
        name: draft.name,
        target_amount: String(draft.targetAmount),
        linked_account_id: linkedAccountId,
        target_date: draft.targetDate,
        note: draft.note ?? undefined,
        status: draft.status,
      })
      if (!res.result || !res.data) return 'skip'
      await markGoalSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeGoalRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await financeGoalAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeGoalRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      // pending_update/pending_delete 打到已被其他裝置刪除的目標：視為成功，不當錯誤處理
      // （pending_update 的 404 可能是引用的分類／帳戶不存在，需先確認本體是否還在）
      return resolveWriteNotFound(
        draft,
        (id) => financeGoalAPI.getById(id),
        removeGoalRecord,
        (uuid) => setGoalStatus(uuid, 'blocked'),
      )
    }
    if (isServerUnreachable(error)) return 'network-down'
    // 草稿資料錯誤只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
    if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
      if (draft.syncStatus !== 'pending_delete') {
        await setGoalStatus(draft.clientUuid, 'blocked')
      }
      return 'skip'
    }
    if (
      error instanceof AppError &&
      (error.status === 403 || error.status === 404 || error.status === 409)
    ) {
      // 403：權限不足；404（只會落在 pending_create，見上面的 update/delete 已提早處理）：
      // 綁定的帳戶已被其他裝置刪除；409：綁定帳戶已有其他未封存目標——都需要使用者手動處理，
      // 先標成 blocked 讓 retryBlocked 之後重試。
      await setGoalStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/** 依序推送所有待送出的目標草稿；遇到斷線就整批中止，其餘留給下次同步重試。
 *  刪除排最前面：同一帳戶「刪舊目標、建新目標」時，後端的一帳戶一目標唯一限制才不會擋下建立。 */
export async function pushAllPendingGoals(): Promise<FinancePushBatch> {
  const all = await listPendingGoals()
  const pending = [
    ...all.filter((draft) => draft.syncStatus === 'pending_delete'),
    ...all.filter((draft) => draft.syncStatus !== 'pending_delete'),
  ]
  return pushDraftsIsolated(pending, pushGoalDraft)
}

export type TransactionPushOutcome = 'ok' | 'skip' | 'network-down'

export async function pushTransactionDraft(
  draft: FinanceTransactionMirrorRecord,
): Promise<TransactionPushOutcome> {
  try {
    if (draft.syncStatus === 'pending_create') {
      const accountId = await resolveAccountServerId(draft.accountClientUuid)
      if (accountId == null) return 'skip'
      let categoryId: number | undefined
      if (draft.categoryClientUuid) {
        const resolved = await resolveCategoryServerId(draft.categoryClientUuid)
        if (resolved == null) return 'skip'
        categoryId = resolved
      }
      let transferAccountId: number | undefined
      if (draft.transferAccountClientUuid) {
        const resolved = await resolveAccountServerId(draft.transferAccountClientUuid)
        if (resolved == null) return 'skip'
        transferAccountId = resolved
      }
      const res = await financeTransactionAPI.create({
        account_id: accountId,
        category_id: categoryId,
        transaction_type: draft.transactionType,
        amount: String(draft.amount),
        transaction_at: draft.transactionAt,
        merchant: draft.merchant ?? undefined,
        description: draft.description ?? undefined,
        note: draft.note ?? undefined,
        transfer_account_id: transferAccountId,
        client_uuid: draft.clientUuid,
      })
      if (!res.result || !res.data) return 'skip'
      await markTransactionSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_update') {
      if (draft.serverId == null) return 'skip'
      let categoryId: number | undefined
      if (draft.categoryClientUuid) {
        const resolved = await resolveCategoryServerId(draft.categoryClientUuid)
        if (resolved == null) return 'skip'
        categoryId = resolved
      }
      const res = await financeTransactionAPI.update(draft.serverId, {
        amount: String(draft.amount),
        transaction_at: draft.transactionAt,
        merchant: draft.merchant ?? undefined,
        description: draft.description ?? undefined,
        note: draft.note ?? undefined,
        category_id: categoryId,
      })
      if (!res.result || !res.data) return 'skip'
      await markTransactionSyncedIfUnchanged(draft, res.data.id)
      return 'ok'
    }

    if (draft.syncStatus === 'pending_delete') {
      if (draft.serverId == null) {
        await removeTransactionRecord(draft.clientUuid)
        return 'ok'
      }
      const res = await financeTransactionAPI.delete(draft.serverId)
      // 比照 create/update：2xx＋result:false 代表後端未刪除，保留本機刪除意圖
      if (!res.result) return 'skip'
      await removeTransactionRecord(draft.clientUuid)
      return 'ok'
    }

    return 'skip'
  } catch (error) {
    if (
      error instanceof AppError &&
      error.status === 404 &&
      (draft.syncStatus === 'pending_update' || draft.syncStatus === 'pending_delete')
    ) {
      // pending_update/pending_delete 打到已被其他裝置刪除的交易：視為成功，不當錯誤處理
      // （pending_update 的 404 可能是引用的分類／帳戶不存在，需先確認本體是否還在）
      return resolveWriteNotFound(
        draft,
        (id) => financeTransactionAPI.getById(id),
        removeTransactionRecord,
        (uuid) => setTransactionStatus(uuid, 'blocked'),
      )
    }
    if (isServerUnreachable(error)) return 'network-down'
    // 草稿資料錯誤只跳過這筆；刪除意圖保留 pending_delete，避免 retryBlocked 將它改成更新。
    if (error instanceof AppError && (error.status === 400 || error.status === 422)) {
      if (draft.syncStatus !== 'pending_delete') {
        await setTransactionStatus(draft.clientUuid, 'blocked')
      }
      return 'skip'
    }
    if (
      error instanceof AppError &&
      (error.status === 403 || error.status === 404 || error.status === 409)
    ) {
      // 403：權限不足；404（只會落在 pending_create，見上面的 update/delete 已提早處理）：
      // 參照的帳戶／分類已被其他裝置刪除——`resolveAccountServerId`／`resolveCategoryServerId`
      // 只查本機鏡像，本機還沒拉到刪除前會回傳過期的 serverId，實際打 API 才會 404；
      // 409：交易涉及的帳戶已封存等業務衝突。都需要使用者手動處理（重新選擇），先標成 blocked
      // 讓 retryBlocked 之後重試，不能無限靜默 skip 下去。
      await setTransactionStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    throw error
  }
}

/** 依序推送所有待送出的交易草稿；遇到斷線就整批中止，其餘留給下次同步重試。 */
export async function pushAllPendingTransactions(): Promise<FinancePushBatch> {
  const pending = await listPendingTransactions()
  return pushDraftsIsolated(pending, pushTransactionDraft)
}

/** 依 FK 依賴順序（Account／Category → Budget／Goal → Transaction）推送全部 5 個子項目待送出的
 *  草稿——涵蓋 pending_create／pending_update／pending_delete 三種狀態（`listPendingXxx()` 皆已
 *  含這三態，見各自 `tableHelpers.listPending`），任一子項目失敗不擋其餘子項目（各自內部已有自己
 *  的 try 語意，這裡只是循序呼叫）。最後兩步反過來依賴：分類刪除要等引用它的預算／交易先刪掉，
 *  帳戶封存要等掛在它底下的交易先推上去。供 `syncOrchestrator.ts` 在 App 啟動／斷線恢復時呼叫，
 *  也供各頁「立即同步」與 `useFinanceAccessMode.ts::toggleSyncWithBackfill` 在切到同步、
 *  `backfillPushToServer()` 只處理全新紀錄後，補推已同步過但離線期間被改過/刪過的紀錄。 */
export async function pushAllPendingFinance(): Promise<FinancePushBatch & { notice?: string }> {
  const pushers = [
    pushAllPendingAccounts,
    pushAllPendingCategories,
    pushAllPendingBudgets,
    pushAllPendingGoals,
    pushAllPendingTransactions,
    pushPendingCategoryDeletions,
    pushPendingAccountClosures,
  ]
  let undelivered = 0
  let firstError: unknown
  for (const push of pushers) {
    try {
      const result = await push()
      undelivered += result.undelivered
      if (result.networkDown) {
        if (firstError !== undefined) {
          console.warn('[financePushQueue] 斷線前已有階段推送錯誤', firstError)
        }
        return { networkDown: true, undelivered, notice: undeliveredNotice(undelivered) }
      }
    } catch (error) {
      // 該階段失敗不擋後續階段；FK 相依的後續草稿解析不到 serverId 時會 skip，不會誤送
      firstError ??= error
    }
  }
  if (firstError !== undefined) throw firstError
  return { networkDown: false, undelivered, notice: undeliveredNotice(undelivered) }
}

/** 有未送達的異動時，給手動同步／切換同步顯示的說明；沒有就不帶 */
function undeliveredNotice(undelivered: number): string | undefined {
  return undelivered > 0
    ? `有 ${undelivered} 筆異動未能送達伺服器（被伺服器拒絕或被擋下），請到對應頁面查看待同步項目`
    : undefined
}
