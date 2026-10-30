import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import {
  archiveGoal,
  assertBindable,
  assertNoActiveGoalOnAccount,
  createGoal,
  createGoalExclusively,
  deleteGoal,
  deleteGoalsLinkedToAccount,
  deriveDisplay,
  getByClientUuid,
  listGoals,
  updateGoal,
  updateGoalExclusively,
} from './goalRepository'
import type { FinanceAccountMirrorRecord, OfflineGoalInput } from './types'

const ACCOUNT_A = 'account-a'
const ACCOUNT_B = 'account-b'

function assetAccount(
  overrides: Partial<FinanceAccountMirrorRecord> = {},
): FinanceAccountMirrorRecord {
  return {
    clientUuid: ACCOUNT_A,
    serverId: null,
    name: '日常帳戶',
    accountType: 'bank',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 1000,
    currentBalance: 1000,
    note: null,
    creditCardSettings: null,
    isClosed: false,
    syncStatus: 'pending_create',
    ...overrides,
  }
}

function goalInput(overrides: Partial<OfflineGoalInput> = {}): OfflineGoalInput {
  return {
    name: '旅遊基金',
    targetAmount: 100000,
    linkedAccountClientUuid: ACCOUNT_A,
    targetDate: null,
    note: null,
    ...overrides,
  }
}

describe('goalRepository CRUD', () => {
  beforeEach(async () => {
    await offlineDb.financeGoalMirror.clear()
  })

  it('createGoal 初始狀態為 active，產生 clientUuid／serverId:null／syncStatus:pending_create', async () => {
    const record = await createGoal(goalInput())
    expect(record.status).toBe('active')
    expect(record.serverId).toBeNull()
    expect(record.syncStatus).toBe('pending_create')
    expect(await getByClientUuid(record.clientUuid)).toEqual(record)
  })

  it('updateGoal：未傳的欄位維持原值', async () => {
    const record = await createGoal(goalInput())
    const updated = await updateGoal(record.clientUuid, { name: '新基金名稱' })
    expect(updated?.name).toBe('新基金名稱')
    expect(updated?.targetAmount).toBe(100000)
  })

  it('archiveGoal 把 status 設為 archived', async () => {
    const record = await createGoal(goalInput())
    const archived = await archiveGoal(record.clientUuid)
    expect(archived?.status).toBe('archived')
  })

  it('deleteGoal：從沒推送過（serverId 為 null）直接整列刪除', async () => {
    const record = await createGoal(goalInput())
    await deleteGoal(record.clientUuid)
    expect(await getByClientUuid(record.clientUuid)).toBeUndefined()
  })

  it('deleteGoal：已經同步過（有 serverId）改標記 pending_delete，不立即整列刪除', async () => {
    const record = await createGoal(goalInput())
    await offlineDb.financeGoalMirror.update(record.clientUuid, {
      serverId: 9,
      syncStatus: 'synced',
    })

    await deleteGoal(record.clientUuid)

    const updated = await getByClientUuid(record.clientUuid)
    expect(updated?.syncStatus).toBe('pending_delete')
    expect(updated?.serverId).toBe(9)
  })
})

describe('assertBindable', () => {
  it('負債型帳戶不可綁定', () => {
    expect(() => assertBindable(assetAccount({ accountNature: 'liability' }))).toThrow(
      '負債型帳戶（信用卡/貸款）不可綁定財務目標',
    )
  })

  it('已封存帳戶不可綁定', () => {
    expect(() => assertBindable(assetAccount({ isClosed: true }))).toThrow(
      '已封存的帳戶不可綁定財務目標',
    )
  })

  it('資產且未封存的帳戶可以綁定', () => {
    expect(() => assertBindable(assetAccount())).not.toThrow()
  })
})

describe('assertNoActiveGoalOnAccount', () => {
  beforeEach(async () => {
    await offlineDb.financeGoalMirror.clear()
  })

  it('比照後端 uq_finance_goal_non_archived_linked_account：帳戶已有未封存目標時拒絕', async () => {
    await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await expect(assertNoActiveGoalOnAccount(ACCOUNT_A)).rejects.toThrow(
      '此帳戶已有未封存的財務目標，請先封存後再操作',
    )
  })

  it('待同步刪除的目標不算佔用（比照後端索引條件 deleted_at IS NULL）', async () => {
    const record = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await offlineDb.financeGoalMirror.update(record.clientUuid, {
      serverId: 7,
      syncStatus: 'synced',
    })
    await deleteGoal(record.clientUuid)

    await expect(assertNoActiveGoalOnAccount(ACCOUNT_A)).resolves.toBeUndefined()
  })

  it('已封存的目標不算佔用', async () => {
    const record = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await archiveGoal(record.clientUuid)
    await expect(assertNoActiveGoalOnAccount(ACCOUNT_A)).resolves.toBeUndefined()
  })

  it('編輯自己時排除自身目標', async () => {
    const record = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await expect(assertNoActiveGoalOnAccount(ACCOUNT_A, record.clientUuid)).resolves.toBeUndefined()
  })

  it('不同帳戶互不影響', async () => {
    await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await expect(assertNoActiveGoalOnAccount(ACCOUNT_B)).resolves.toBeUndefined()
  })
})

describe('deriveDisplay', () => {
  it('委派 linkedGoalSync 依連結帳戶即時餘額覆算（純讀取，不寫回 Dexie）', async () => {
    const record = await createGoal(goalInput({ targetAmount: 1000 }))
    const account = assetAccount({ currentBalance: 1000 })

    const derived = deriveDisplay(record, account)

    expect(derived).toEqual({ currentAmount: 1000, status: 'completed' })
    // 沒有寫回 Dexie：重新讀取仍是建立時的 active
    expect((await getByClientUuid(record.clientUuid))?.status).toBe('active')
  })
})

describe('deleteGoalsLinkedToAccount', () => {
  beforeEach(async () => {
    await offlineDb.financeGoalMirror.clear()
  })

  it('比照後端 CloseFinanceAccountUseCase：連動移除掛在該帳戶下的所有目標', async () => {
    const goalOnA = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    const goalOnB = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_B }))

    await deleteGoalsLinkedToAccount(ACCOUNT_A)

    expect(await getByClientUuid(goalOnA.clientUuid)).toBeUndefined()
    expect(await getByClientUuid(goalOnB.clientUuid)).toEqual(goalOnB)
  })

  it('已封存的歷史目標不被連動刪除（比照後端只軟刪 active／completed）', async () => {
    const active = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    const archived = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await offlineDb.financeGoalMirror.update(archived.clientUuid, { status: 'archived' })

    await deleteGoalsLinkedToAccount(ACCOUNT_A)

    expect(await getByClientUuid(active.clientUuid)).toBeUndefined()
    expect((await getByClientUuid(archived.clientUuid))?.status).toBe('archived')
  })

  it('列表為空時安靜結束，不丟例外', async () => {
    await expect(deleteGoalsLinkedToAccount(ACCOUNT_A)).resolves.toBeUndefined()
  })

  it('已同步過（有 serverId）的目標改標記 pending_delete，不整列硬刪除', async () => {
    const goalOnA = await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await offlineDb.financeGoalMirror.update(goalOnA.clientUuid, {
      serverId: 9,
      syncStatus: 'synced',
    })

    await deleteGoalsLinkedToAccount(ACCOUNT_A)

    const updated = await getByClientUuid(goalOnA.clientUuid)
    expect(updated?.syncStatus).toBe('pending_delete')
    expect(updated?.serverId).toBe(9)
  })
})

describe('listGoals', () => {
  it('回傳全部目標', async () => {
    await offlineDb.financeGoalMirror.clear()
    await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_A }))
    await createGoal(goalInput({ linkedAccountClientUuid: ACCOUNT_B }))
    expect(await listGoals()).toHaveLength(2)
  })
})

describe('帳戶唯一未封存目標的檢查與寫入是同一個 transaction', () => {
  beforeEach(async () => {
    await offlineDb.financeGoalMirror.clear()
  })

  it('兩個 caller 同時對同一帳戶建立目標：恰好一個成功，另一個被擋下，資料庫只有一筆', async () => {
    const results = await Promise.allSettled([
      createGoalExclusively(goalInput({ name: '目標 A' })),
      createGoalExclusively(goalInput({ name: '目標 B' })),
    ])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    const rejected = results.find((result) => result.status === 'rejected')
    expect((rejected as PromiseRejectedResult).reason.message).toContain('已有未封存的財務目標')
    expect(await listGoals()).toHaveLength(1)
  })

  it('不同帳戶的目標可同時建立', async () => {
    await Promise.all([
      createGoalExclusively(goalInput({ linkedAccountClientUuid: ACCOUNT_A })),
      createGoalExclusively(goalInput({ linkedAccountClientUuid: ACCOUNT_B })),
    ])

    expect(await listGoals()).toHaveLength(2)
  })

  it('兩個 caller 同時把各自的 archived 目標改回 active（同帳戶）：恰好一個成功', async () => {
    const first = await createGoal(goalInput({ name: '舊目標 1' }))
    await updateGoal(first.clientUuid, { status: 'archived' })
    const second = await createGoal(goalInput({ name: '舊目標 2' }))
    await updateGoal(second.clientUuid, { status: 'archived' })

    const results = await Promise.allSettled([
      updateGoalExclusively(first.clientUuid, { status: 'active' }),
      updateGoalExclusively(second.clientUuid, { status: 'active' }),
    ])

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    const goals = await listGoals()
    expect(goals.filter((goal) => goal.status === 'active')).toHaveLength(1)
  })
})
