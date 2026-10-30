import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import type {
  FinanceAccountMirrorRecord,
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceGoalMirrorRecord,
  FinanceTransactionMirrorRecord,
} from './types'
import {
  closeAccount,
  createAccount,
  getByClientUuid as getAccountByClientUuid,
  reactivateAccount,
} from './accountRepository'
import { createBudget, deleteBudget } from './budgetRepository'
import { createCategory, deleteCategory } from './categoryRepository'
import { createGoal, deleteGoal } from './goalRepository'
import { createTransaction, updateTransaction } from './transactionRepository'
import {
  pushAccountDraft,
  pushAllPendingAccounts,
  pushAllPendingBudgets,
  pushAllPendingCategories,
  pushAllPendingFinance,
  pushAllPendingGoals,
  pushAllPendingTransactions,
  pushBudgetDraft,
  pushCategoryDraft,
  pushGoalDraft,
  pushPendingAccountClosures,
  pushTransactionDraft,
  resolveAccountServerId,
  resolveCategoryServerId,
} from './pushQueue'

const mocks = vi.hoisted(() => ({
  accountCreate: vi.fn(),
  accountUpdate: vi.fn(),
  accountClose: vi.fn(),
  accountReactivate: vi.fn(),
  categoryDelete: vi.fn().mockResolvedValue({ result: true, data: true }),
  budgetCreate: vi.fn(),
  budgetUpdate: vi.fn(),
  budgetDelete: vi.fn().mockResolvedValue({ result: true, data: true }),
  budgetGetById: vi.fn(),
  goalGetById: vi.fn(),
  transactionGetById: vi.fn(),
  categoryCreate: vi.fn(),
  categoryList: vi.fn(),
  categoryUpdate: vi.fn(),
  goalCreate: vi.fn(),
  goalUpdate: vi.fn(),
  goalDelete: vi.fn().mockResolvedValue({ result: true, data: true }),
  transactionCreate: vi.fn(),
  transactionUpdate: vi.fn(),
  transactionDelete: vi.fn().mockResolvedValue({ result: true, data: true }),
}))

vi.mock('../api', () => ({
  financeAccountAPI: {
    create: mocks.accountCreate,
    update: mocks.accountUpdate,
    close: mocks.accountClose,
    reactivate: mocks.accountReactivate,
  },
  financeBudgetAPI: {
    create: mocks.budgetCreate,
    update: mocks.budgetUpdate,
    delete: mocks.budgetDelete,
    getById: mocks.budgetGetById,
  },
  financeCategoryAPI: {
    listAll: mocks.categoryList,
    create: mocks.categoryCreate,
    update: mocks.categoryUpdate,
    delete: mocks.categoryDelete,
  },
  financeGoalAPI: {
    create: mocks.goalCreate,
    update: mocks.goalUpdate,
    delete: mocks.goalDelete,
    getById: mocks.goalGetById,
  },
  financeTransactionAPI: {
    create: mocks.transactionCreate,
    update: mocks.transactionUpdate,
    delete: mocks.transactionDelete,
    getById: mocks.transactionGetById,
  },
}))

function notFoundError(message: string): AppError {
  return new AppError({ code: 'RES_NOT_FOUND', handled: false, message, status: 404 })
}

function networkDownError(): AppError {
  return new AppError({ code: 'NETWORK_DOWN', handled: false, message: '斷線', status: 0 })
}

function gatewayDownError(status: 502 | 503 | 504): AppError {
  return new AppError({ code: 'SYS_UNAVAILABLE', handled: false, message: '閘道不可用', status })
}

function forbiddenError(): AppError {
  return new AppError({ code: 'ACCESS_DENIED', handled: false, message: '權限不足', status: 403 })
}

function conflictError(): AppError {
  return new AppError({ code: 'CONFLICT', handled: false, message: '衝突', status: 409 })
}

function draftValidationError(status: 400 | 422): AppError {
  return new AppError({
    code: status === 400 ? 'BIZ_RULE_VIOLATION' : 'VALIDATION_ERROR',
    handled: true,
    message: '草稿資料驗證失敗',
    status,
  })
}

const RESPONSE_BASE = {
  sort_order: 0,
  parent_id: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('finance pushQueue: pushCategoryDraft 父分類解析', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('parentServerId 直接透傳到 create payload 的 parent_id', async () => {
    mocks.categoryCreate.mockResolvedValue({
      result: true,
      data: { id: 99, ...RESPONSE_BASE, parent_id: 10 },
    })
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 2,
      parentServerId: 10,
      parentClientUuid: null,
    })

    const outcome = await pushCategoryDraft(draft)

    expect(outcome).toBe('ok')
    expect(mocks.categoryCreate).toHaveBeenCalledWith(
      expect.objectContaining({ parent_id: 10, sort_order: 2 }),
    )
  })

  it('503 閘道故障：分類草稿回傳 network-down 並保留狀態', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate.mockRejectedValueOnce(gatewayDownError(503))

    expect(await pushCategoryDraft(draft)).toBe('network-down')
    expect((await offlineDb.financeCategoryMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_create',
    )
  })

  it('parentClientUuid 指向尚未推送的本機草稿：先推送父分類拿到伺服器 id，再帶入子分類的 create payload', async () => {
    const parent = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 501, ...RESPONSE_BASE } })
      .mockResolvedValueOnce({ result: true, data: { id: 502, ...RESPONSE_BASE, parent_id: 501 } })

    const outcome = await pushCategoryDraft(child)

    expect(outcome).toBe('ok')
    expect(mocks.categoryCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ parent_id: 501 }),
    )
    const storedParent = await offlineDb.financeCategoryMirror.get(parent.clientUuid)
    expect(storedParent?.serverId).toBe(501)
  })

  it('父分類草稿推送失敗時，子分類整筆 skip，不呼叫子分類的 create', async () => {
    const parent = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate.mockResolvedValueOnce({ result: false, message: 'boom' })

    const outcome = await pushCategoryDraft(child)

    expect(outcome).toBe('skip')
    expect(mocks.categoryCreate).toHaveBeenCalledTimes(1)
  })

  it('markCategorySynced 收到完整回填欄位並清空 parentClientUuid', async () => {
    const parent = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const child = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 3,
      parentServerId: null,
      parentClientUuid: parent.clientUuid,
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 501, ...RESPONSE_BASE } })
      .mockResolvedValueOnce({
        result: true,
        data: { id: 502, ...RESPONSE_BASE, sort_order: 3, parent_id: 501 },
      })

    await pushCategoryDraft(child)

    const stored = await offlineDb.financeCategoryMirror.get(child.clientUuid)
    expect(stored).toMatchObject({
      serverId: 502,
      sortOrder: 3,
      parentServerId: 501,
      parentClientUuid: null,
      syncStatus: 'synced',
    })
  })

  it('pending_update 保留 null 顏色與 sort_order，不送 parent_id（父分類建立後不可變更）', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 1,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(draft.clientUuid, {
      serverId: 200,
      syncStatus: 'pending_update',
      sortOrder: 7,
    })
    const updated = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.categoryUpdate.mockResolvedValue({
      result: true,
      data: { id: 200, ...RESPONSE_BASE, sort_order: 7 },
    })

    const outcome = await pushCategoryDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.categoryUpdate).toHaveBeenCalledWith(
      200,
      expect.not.objectContaining({ parent_id: expect.anything() }),
    )
    expect(mocks.categoryUpdate).toHaveBeenCalledWith(
      200,
      expect.objectContaining({ color: null, sort_order: 7 }),
    )
  })

  it('pending_update 圖示被清除（null）時送 icon: null，後端才會真的清掉舊圖示', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: '🍜',
      color: null,
      sortOrder: 1,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(draft.clientUuid, {
      serverId: 201,
      syncStatus: 'pending_update',
      icon: null,
    })
    const updated = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.categoryUpdate.mockResolvedValue({
      result: true,
      data: { id: 201, ...RESPONSE_BASE, icon: null },
    })

    await pushCategoryDraft(updated)

    expect(mocks.categoryUpdate).toHaveBeenCalledWith(201, expect.objectContaining({ icon: null }))
  })

  it('pending_delete 遇到 422：保留刪除意圖並回傳 skip', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(draft.clientUuid, {
      serverId: 200,
      syncStatus: 'pending_delete',
    })
    const pendingDelete = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    if (!pendingDelete) throw new Error('setup failed')
    mocks.categoryDelete.mockRejectedValueOnce(draftValidationError(422))

    expect(await pushCategoryDraft(pendingDelete)).toBe('skip')
    expect((await offlineDb.financeCategoryMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_delete',
    )
  })

  it('pending_delete 收到 2xx＋result:false：保留刪除意圖並回傳 skip', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(draft.clientUuid, {
      serverId: 200,
      syncStatus: 'pending_delete',
    })
    const pendingDelete = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    if (!pendingDelete) throw new Error('setup failed')
    mocks.categoryDelete.mockResolvedValueOnce({
      result: false,
      message: '後端拒絕刪除',
      data: null,
    })

    expect(await pushCategoryDraft(pendingDelete)).toBe('skip')
    expect((await offlineDb.financeCategoryMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_delete',
    )
  })
})

describe('finance pushQueue: resolveCategoryServerId', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('已有 serverId 時直接回傳，不呼叫 API', async () => {
    const record = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(record.clientUuid, { serverId: 55 })

    expect(await resolveCategoryServerId(record.clientUuid)).toBe(55)
    expect(mocks.categoryCreate).not.toHaveBeenCalled()
  })

  it('尚未推送時立即推送一次，成功回傳新 id', async () => {
    const record = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate.mockResolvedValue({ result: true, data: { id: 77, ...RESPONSE_BASE } })

    expect(await resolveCategoryServerId(record.clientUuid)).toBe(77)
  })

  it('找不到該 clientUuid 時回傳 null', async () => {
    expect(await resolveCategoryServerId('missing')).toBeNull()
  })
})

describe('finance pushQueue: pending_create 遇到 404（參照的關聯資源已被其他裝置刪除）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('分類建立時參照的父分類已被刪除：標成 blocked 而非拋出未捕捉例外', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: 999, // 父分類已在其他裝置被刪除，這個 id 對後端已經不存在
      parentClientUuid: null,
    })
    mocks.categoryCreate.mockRejectedValueOnce(notFoundError('找不到分類'))

    const outcome = await pushCategoryDraft(draft)

    expect(outcome).toBe('skip')
    const stored = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('blocked')
  })

  it('建立撞到同層同名的既有分類（409）：併入伺服器既有分類並標成已同步', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate.mockRejectedValueOnce(conflictError())
    mocks.categoryList.mockResolvedValueOnce({
      result: true,
      data: {
        items: [
          // 同名但是系統分類：不可被當成合併目標
          { ...RESPONSE_BASE, id: 5, name: '外食', category_type: 'expense', is_system: true },
          { ...RESPONSE_BASE, id: 77, name: '外食', category_type: 'expense', is_system: false },
        ],
      },
    })

    const outcome = await pushCategoryDraft(draft)

    expect(outcome).toBe('ok')
    const stored = await offlineDb.financeCategoryMirror.get(draft.clientUuid)
    expect(stored?.serverId).toBe(77)
    expect(stored?.syncStatus).toBe('synced')
  })

  it('409 但伺服器清單找不到同名分類：維持 blocked，不誤合併', async () => {
    const draft = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate.mockRejectedValueOnce(conflictError())
    mocks.categoryList.mockResolvedValueOnce({ result: true, data: { items: [] } })

    const outcome = await pushCategoryDraft(draft)

    expect(outcome).toBe('skip')
    expect((await offlineDb.financeCategoryMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
  })

  it('交易建立時參照的分類已被其他裝置刪除（本機鏡像的 serverId 過期）：標成 blocked 而非無限靜默 skip', async () => {
    const account = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, {
      serverId: 7,
      syncStatus: 'synced',
    })
    const category = await createCategory({
      name: '外食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    // 本機鏡像還留著這筆分類、以為它已經同步過（serverId: 42）；但實際上已經在其他裝置被刪除，
    // resolveCategoryServerId 只查本機鏡像，查不出這個落差，要實際打 API 才會 404。
    await offlineDb.financeCategoryMirror.update(category.clientUuid, {
      serverId: 42,
      syncStatus: 'synced',
    })
    const transaction = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: category.clientUuid,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.transactionCreate.mockRejectedValueOnce(notFoundError('找不到分類'))

    const outcome = await pushTransactionDraft(transaction)

    expect(outcome).toBe('skip')
    const stored = await offlineDb.financeTransactionMirror.get(transaction.clientUuid)
    expect(stored?.syncStatus).toBe('blocked')
  })
})

describe('finance pushQueue: pushAccountDraft', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
  })

  it('pending_create 成功：帶信用卡設定，markSynced 寫回 serverId 並標成 synced', async () => {
    const draft = await createAccount({
      name: '信用卡',
      accountType: 'credit_card',
      accountNature: 'liability',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: { creditLimit: 50000, billingDay: 5, paymentDueDay: 15 },
    })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 88 } })

    const outcome = await pushAccountDraft(draft)

    expect(outcome).toBe('ok')
    expect(mocks.accountCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        credit_card_settings: { credit_limit: '50000', billing_day: 5, payment_due_day: 15 },
        client_uuid: draft.clientUuid,
      }),
    )
    const stored = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    expect(stored).toMatchObject({ serverId: 88, syncStatus: 'synced' })
  })

  it('pending_create 回應 result:false：視為 skip，不寫入 markSynced', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockResolvedValue({ result: false, message: 'boom' })

    const outcome = await pushAccountDraft(draft)

    expect(outcome).toBe('skip')
    const stored = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('pending_create')
  })

  it('pending_update 但尚未有 serverId：skip，不呼叫 API', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(draft.clientUuid, { syncStatus: 'pending_update' })
    const updated = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushAccountDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.accountUpdate).not.toHaveBeenCalled()
  })

  it('pending_update 成功：無信用卡設定時送 credit_card_settings: null', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(draft.clientUuid, {
      serverId: 10,
      syncStatus: 'pending_update',
      name: '改名帳戶',
    })
    const updated = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.accountUpdate.mockResolvedValue({ result: true, data: { id: 10 } })

    const outcome = await pushAccountDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.accountUpdate).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ name: '改名帳戶', credit_card_settings: null }),
    )
  })

  it('syncStatus 為 synced（既有已同步紀錄誤入佇列）：直接 skip，不呼叫任何 API', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(draft.clientUuid, { syncStatus: 'synced' })
    const updated = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushAccountDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.accountCreate).not.toHaveBeenCalled()
    expect(mocks.accountUpdate).not.toHaveBeenCalled()
  })

  it('502 閘道故障：帳戶草稿回傳 network-down，不改動 syncStatus', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(gatewayDownError(502))

    const outcome = await pushAccountDraft(draft)

    expect(outcome).toBe('network-down')
    const stored = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('pending_create')
  })

  it('403 權限不足：標成 blocked 並回傳 skip', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(forbiddenError())

    const outcome = await pushAccountDraft(draft)

    expect(outcome).toBe('skip')
    const stored = await offlineDb.financeAccountMirror.get(draft.clientUuid)
    expect(stored?.syncStatus).toBe('blocked')
  })

  it('409 帳戶名稱與其他未封存帳戶重複：標成 blocked 並回傳 skip', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(
      new AppError({
        code: 'RES_CONFLICT',
        handled: true,
        message: '已有名稱為「日常帳戶」的帳戶',
        status: 409,
      }),
    )

    expect(await pushAccountDraft(draft)).toBe('skip')
    expect((await offlineDb.financeAccountMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
  })

  it.each([400, 422] as const)('%i 草稿資料錯誤：標成 blocked 並回傳 skip', async (status) => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(draftValidationError(status))

    expect(await pushAccountDraft(draft)).toBe('skip')
    expect((await offlineDb.financeAccountMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
  })

  it('503 MODULE_UNAVAILABLE（模組維護中）不是斷線：草稿保持 pending 並往外拋，不回傳 network-down', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const error = new AppError({
      message: '此模組維護中，請稍後再試',
      code: 'MODULE_UNAVAILABLE',
      status: 503,
      handled: true,
    })
    mocks.accountCreate.mockRejectedValueOnce(error)

    await expect(pushAccountDraft(draft)).rejects.toBe(error)
    expect((await offlineDb.financeAccountMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_create',
    )
  })

  it('非預期例外（非 AppError 的網路/權限情境）：原樣往外拋，不吞例外', async () => {
    const draft = await createAccount({
      name: '日常帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(new Error('unexpected'))

    await expect(pushAccountDraft(draft)).rejects.toThrow('unexpected')
  })
})

describe('finance pushQueue: pushAllPendingAccounts／pushAllPendingCategories 批次推送', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
  })

  it('依序推送多筆待送出帳戶，全部成功', async () => {
    const a = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const b = await createAccount({
      name: 'B',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate
      .mockResolvedValueOnce({ result: true, data: { id: 1 } })
      .mockResolvedValueOnce({ result: true, data: { id: 2 } })

    const result = await pushAllPendingAccounts()

    expect(result).toMatchObject({ networkDown: false })
    expect(mocks.accountCreate).toHaveBeenCalledTimes(2)
    expect((await offlineDb.financeAccountMirror.get(a.clientUuid))?.syncStatus).toBe('synced')
    expect((await offlineDb.financeAccountMirror.get(b.clientUuid))?.syncStatus).toBe('synced')
  })

  it('遇到斷線立刻整批中止，剩餘帳戶不再嘗試推送', async () => {
    await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await createAccount({
      name: 'B',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(networkDownError())

    const result = await pushAllPendingAccounts()

    expect(result).toMatchObject({ networkDown: true })
    expect(mocks.accountCreate).toHaveBeenCalledTimes(1)
  })

  it('pushAllPendingCategories 依序推送多筆分類，全部成功', async () => {
    await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await createCategory({
      name: '交通',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 1,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate
      .mockResolvedValueOnce({ result: true, data: { id: 1, ...RESPONSE_BASE } })
      .mockResolvedValueOnce({ result: true, data: { id: 2, ...RESPONSE_BASE } })

    const result = await pushAllPendingCategories()

    expect(result).toMatchObject({ networkDown: false })
    expect(mocks.categoryCreate).toHaveBeenCalledTimes(2)
  })

  it.each([400, 422] as const)('%i 分類草稿標成 blocked 後仍繼續推送下一筆', async (status) => {
    const first = await createCategory({
      name: '第一筆',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const second = await createCategory({
      name: '第二筆',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 1,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.categoryCreate
      .mockRejectedValueOnce(draftValidationError(status))
      .mockResolvedValueOnce({ result: true, data: { id: 2, ...RESPONSE_BASE } })

    const result = await pushAllPendingCategories()

    expect(result).toMatchObject({ networkDown: false, undelivered: 1 }) // 被擋下的那筆要計入未送達
    expect(mocks.categoryCreate).toHaveBeenCalledTimes(2)
    const statuses = [
      (await offlineDb.financeCategoryMirror.get(first.clientUuid))?.syncStatus,
      (await offlineDb.financeCategoryMirror.get(second.clientUuid))?.syncStatus,
    ]
    expect(statuses).toContain('blocked')
    expect(statuses).toContain('synced')
  })
})

describe('finance pushQueue: pushBudgetDraft', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
  })

  it('pending_create 成功：items 的 categoryClientUuid 逐筆解析成伺服器 category_id', async () => {
    const category = await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(category.clientUuid, { serverId: 30 })
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [{ categoryClientUuid: category.clientUuid, limitAmount: 3000 }],
    })
    mocks.budgetCreate.mockResolvedValue({ result: true, data: { id: 55 } })

    const outcome = await pushBudgetDraft(draft)

    expect(outcome).toBe('ok')
    expect(mocks.budgetCreate).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ category_id: 30, limit_amount: '3000' }] }),
    )
    const stored = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    expect(stored).toMatchObject({ serverId: 55, syncStatus: 'synced' })
  })

  it('items 其中一筆的 categoryClientUuid 解析失敗（找不到本機分類）：整筆 skip，不呼叫 create', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [{ categoryClientUuid: 'missing-category', limitAmount: 3000 }],
    })

    const outcome = await pushBudgetDraft(draft)

    expect(outcome).toBe('skip')
    expect(mocks.budgetCreate).not.toHaveBeenCalled()
  })

  it('pending_update 但尚未有 serverId：skip', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, { syncStatus: 'pending_update' })
    const updated = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushBudgetDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.budgetUpdate).not.toHaveBeenCalled()
  })

  it('pending_update 成功', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, {
      serverId: 5,
      syncStatus: 'pending_update',
    })
    const updated = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.budgetUpdate.mockResolvedValue({ result: true, data: { id: 5 } })

    const outcome = await pushBudgetDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.budgetUpdate).toHaveBeenCalledWith(5, expect.objectContaining({ items: [] }))
  })

  it('pending_delete 有 serverId：呼叫 delete API 後移除本機紀錄', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, {
      serverId: 5,
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushBudgetDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.budgetDelete).toHaveBeenCalledWith(5)
    expect(await offlineDb.financeBudgetMirror.get(draft.clientUuid)).toBeUndefined()
  })

  it('pending_delete 收到 2xx＋result:false：保留本機紀錄並回傳 skip', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, {
      serverId: 5,
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    mocks.budgetDelete.mockResolvedValueOnce({ result: false, message: '後端拒絕刪除', data: null })

    const outcome = await pushBudgetDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.budgetDelete).toHaveBeenCalledWith(5)
    expect((await offlineDb.financeBudgetMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_delete',
    )
  })

  it('pending_delete 沒有 serverId（從未推送過就被刪除）：直接移除本機紀錄，不呼叫 API', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, { syncStatus: 'pending_delete' })
    const updated = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushBudgetDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.budgetDelete).not.toHaveBeenCalled()
    expect(await offlineDb.financeBudgetMirror.get(draft.clientUuid)).toBeUndefined()
  })

  it('pending_update 打到 404（已被其他裝置刪除）：視為成功並移除本機紀錄', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, {
      serverId: 5,
      syncStatus: 'pending_update',
    })
    const updated = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.budgetUpdate.mockRejectedValueOnce(notFoundError('找不到預算'))
    mocks.budgetGetById.mockRejectedValueOnce(notFoundError('找不到預算'))

    const outcome = await pushBudgetDraft(updated)

    expect(outcome).toBe('ok')
    expect(await offlineDb.financeBudgetMirror.get(draft.clientUuid)).toBeUndefined()
  })

  it('503 閘道故障：預算草稿回傳 network-down', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    mocks.budgetCreate.mockRejectedValueOnce(gatewayDownError(503))

    expect(await pushBudgetDraft(draft)).toBe('network-down')
  })

  it('403：標成 blocked', async () => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    mocks.budgetCreate.mockRejectedValueOnce(forbiddenError())

    const outcome = await pushBudgetDraft(draft)

    expect(outcome).toBe('skip')
    expect((await offlineDb.financeBudgetMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
  })

  it.each([400, 422] as const)('%i 草稿資料錯誤：預算標成 blocked', async (status) => {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    mocks.budgetCreate.mockRejectedValueOnce(draftValidationError(status))

    expect(await pushBudgetDraft(draft)).toBe('skip')
    expect((await offlineDb.financeBudgetMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
  })
})

describe('finance pushQueue: pushAllPendingBudgets', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeBudgetMirror.clear()
  })

  it('依序推送多筆待送出預算，遇到斷線就整批中止', async () => {
    await createBudget({
      name: 'A',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [],
    })
    await createBudget({
      name: 'B',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [],
    })
    mocks.budgetCreate.mockRejectedValueOnce(networkDownError())

    const result = await pushAllPendingBudgets()

    expect(result).toMatchObject({ networkDown: true })
    expect(mocks.budgetCreate).toHaveBeenCalledTimes(1)
  })
})

describe('finance pushQueue: resolveAccountServerId', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
  })

  it('已有 serverId 時直接回傳，不呼叫 API', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 3 })

    expect(await resolveAccountServerId(account.clientUuid)).toBe(3)
    expect(mocks.accountCreate).not.toHaveBeenCalled()
  })

  it('尚未推送時立即推送一次，成功回傳新 id', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 9 } })

    expect(await resolveAccountServerId(account.clientUuid)).toBe(9)
    const stored = await getAccountByClientUuid(account.clientUuid)
    expect(stored?.serverId).toBe(9)
  })

  it('找不到該 clientUuid：回傳 null，不呼叫 API', async () => {
    expect(await resolveAccountServerId('missing')).toBeNull()
    expect(mocks.accountCreate).not.toHaveBeenCalled()
  })
})

describe('finance pushQueue: pushGoalDraft', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeGoalMirror.clear()
  })

  it('pending_create 成功：linkedAccountClientUuid 解析成伺服器 id 後帶入 create payload', async () => {
    const account = await createAccount({
      name: '儲蓄帳戶',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 20 })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 66 } })

    const outcome = await pushGoalDraft(draft)

    expect(outcome).toBe('ok')
    expect(mocks.goalCreate).toHaveBeenCalledWith(
      expect.objectContaining({ linked_account_id: 20 }),
    )
    expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.serverId).toBe(66)
  })

  describe('pending_create 的已封存目標', () => {
    async function createArchivedDraft(): Promise<Awaited<ReturnType<typeof createGoal>>> {
      const account = await createAccount({
        name: '儲蓄帳戶',
        accountType: 'bank',
        accountNature: 'asset',
        currency: 'TWD',
        initialBalance: 0,
        note: null,
        creditCardSettings: null,
      })
      await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 20 })
      const draft = await createGoal({
        name: '舊目標',
        targetAmount: 50000,
        linkedAccountClientUuid: account.clientUuid,
        targetDate: null,
        note: null,
      })
      await offlineDb.financeGoalMirror.update(draft.clientUuid, { status: 'archived' })
      return (await offlineDb.financeGoalMirror.get(draft.clientUuid))!
    }

    it('建立後補一次 PATCH status=archived，避免已封存目標被復活', async () => {
      const draft = await createArchivedDraft()
      mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 66 } })
      mocks.goalUpdate.mockResolvedValue({ result: true, data: { id: 66 } })

      const outcome = await pushGoalDraft(draft)

      expect(outcome).toBe('ok')
      expect(mocks.goalUpdate).toHaveBeenCalledWith(66, { status: 'archived' })
      expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.syncStatus).toBe('synced')
    })

    it('補 PATCH 未成功時不標成已同步，維持 pending_create 留待重試（create 以 client_uuid 冪等）', async () => {
      const draft = await createArchivedDraft()
      mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 66 } })
      mocks.goalUpdate.mockResolvedValue({ result: false, message: 'boom' })

      const outcome = await pushGoalDraft(draft)

      expect(outcome).toBe('skip')
      expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.syncStatus).toBe(
        'pending_create',
      )
    })

    it('非封存目標建立後不會多打 PATCH', async () => {
      const draft = await createArchivedDraft()
      await offlineDb.financeGoalMirror.update(draft.clientUuid, { status: 'active' })
      const active = (await offlineDb.financeGoalMirror.get(draft.clientUuid))!
      mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 66 } })

      await pushGoalDraft(active)

      expect(mocks.goalUpdate).not.toHaveBeenCalled()
    })
  })

  it('pending_create 但綁定帳戶解析失敗（本機找不到該帳戶）：skip，不呼叫 create', async () => {
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: 'missing-account',
      targetDate: null,
      note: null,
    })

    const outcome = await pushGoalDraft(draft)

    expect(outcome).toBe('skip')
    expect(mocks.goalCreate).not.toHaveBeenCalled()
  })

  it('pending_update 但尚未有 serverId：skip', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(draft.clientUuid, { syncStatus: 'pending_update' })
    const updated = await offlineDb.financeGoalMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushGoalDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.goalUpdate).not.toHaveBeenCalled()
  })

  it('pending_delete 有 serverId：呼叫 delete 後移除本機紀錄', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(draft.clientUuid, {
      serverId: 8,
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeGoalMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushGoalDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.goalDelete).toHaveBeenCalledWith(8)
    expect(await offlineDb.financeGoalMirror.get(draft.clientUuid)).toBeUndefined()
  })

  it('pending_delete 收到 2xx＋result:false：保留本機紀錄並回傳 skip', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(draft.clientUuid, {
      serverId: 8,
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeGoalMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    mocks.goalDelete.mockResolvedValueOnce({ result: false, message: '後端拒絕刪除', data: null })

    const outcome = await pushGoalDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.goalDelete).toHaveBeenCalledWith(8)
    expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_delete',
    )
  })

  it('pending_delete 沒有 serverId：直接移除，不呼叫 API', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(draft.clientUuid, { syncStatus: 'pending_delete' })
    const updated = await offlineDb.financeGoalMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushGoalDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.goalDelete).not.toHaveBeenCalled()
  })

  it('pending_update 打到 404：視為成功並移除本機紀錄', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(draft.clientUuid, {
      serverId: 8,
      syncStatus: 'pending_update',
    })
    const updated = await offlineDb.financeGoalMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.goalUpdate.mockRejectedValueOnce(notFoundError('找不到目標'))
    mocks.goalGetById.mockRejectedValueOnce(notFoundError('找不到目標'))

    const outcome = await pushGoalDraft(updated)

    expect(outcome).toBe('ok')
    expect(await offlineDb.financeGoalMirror.get(draft.clientUuid)).toBeUndefined()
  })

  it('504 閘道故障：目標草稿回傳 network-down', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    mocks.goalCreate.mockRejectedValueOnce(gatewayDownError(504))

    expect(await pushGoalDraft(draft)).toBe('network-down')
  })

  it('409（綁定帳戶已有其他未封存目標）：標成 blocked', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    mocks.goalCreate.mockRejectedValueOnce(conflictError())

    const outcome = await pushGoalDraft(draft)

    expect(outcome).toBe('skip')
    expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
  })

  it.each([400, 422] as const)('%i 草稿資料錯誤：目標標成 blocked', async (status) => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    mocks.goalCreate.mockRejectedValueOnce(draftValidationError(status))

    expect(await pushGoalDraft(draft)).toBe('skip')
    expect((await offlineDb.financeGoalMirror.get(draft.clientUuid))?.syncStatus).toBe('blocked')
  })
})

describe('finance pushQueue: pushAllPendingGoals／pushAllPendingTransactions 批次推送', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('pushAllPendingGoals 遇到斷線就整批中止', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    await createGoal({
      name: 'A',
      targetAmount: 1000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    mocks.goalCreate.mockRejectedValueOnce(networkDownError())

    const result = await pushAllPendingGoals()

    expect(result).toMatchObject({ networkDown: true })
  })

  it('pushAllPendingTransactions 依序推送多筆交易，全部成功', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'income',
      amount: 200,
      transactionAt: '2026-08-17T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.transactionCreate
      .mockResolvedValueOnce({ result: true, data: { id: 1 } })
      .mockResolvedValueOnce({ result: true, data: { id: 2 } })

    const result = await pushAllPendingTransactions()

    expect(result).toMatchObject({ networkDown: false })
    expect(mocks.transactionCreate).toHaveBeenCalledTimes(2)
  })
})

describe('finance pushQueue: pushTransactionDraft', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('pending_create 成功：轉帳交易的 transferAccountClientUuid 也一併解析成伺服器 id', async () => {
    const from = await createAccount({
      name: '帳戶A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const to = await createAccount({
      name: '帳戶B',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(from.clientUuid, { serverId: 1 })
    await offlineDb.financeAccountMirror.update(to.clientUuid, { serverId: 2 })
    const draft = await createTransaction({
      accountClientUuid: from.clientUuid,
      categoryClientUuid: null,
      transactionType: 'transfer',
      amount: 500,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: to.clientUuid,
    })
    mocks.transactionCreate.mockResolvedValue({ result: true, data: { id: 100 } })

    const outcome = await pushTransactionDraft(draft)

    expect(outcome).toBe('ok')
    expect(mocks.transactionCreate).toHaveBeenCalledWith(
      expect.objectContaining({ account_id: 1, transfer_account_id: 2 }),
    )
  })

  describe('推送期間本機又被編輯（compare-and-set）', () => {
    async function createDraftWithAccount(): Promise<
      Awaited<ReturnType<typeof createTransaction>>
    > {
      const account = await createAccount({
        name: '帳戶A',
        accountType: 'bank',
        accountNature: 'asset',
        currency: 'TWD',
        initialBalance: 0,
        note: null,
        creditCardSettings: null,
      })
      await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
      return createTransaction({
        accountClientUuid: account.clientUuid,
        categoryClientUuid: null,
        transactionType: 'adjustment_add',
        amount: 100,
        transactionAt: '2026-08-16T00:00:00Z',
        merchant: null,
        description: null,
        note: null,
        transferAccountClientUuid: null,
      })
    }

    it('create 送出期間使用者改了金額：帶入 serverId，但保留 pending_update 與新金額，不蓋掉新編輯', async () => {
      const draft = await createDraftWithAccount()
      let resolveCreate: (value: unknown) => void = () => undefined
      mocks.transactionCreate.mockReturnValue(
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
      )

      const pushing = pushTransactionDraft(draft)
      await vi.waitFor(() => expect(mocks.transactionCreate).toHaveBeenCalled())
      await updateTransaction(draft.clientUuid, {
        amount: 250,
        transactionAt: draft.transactionAt,
        merchant: null,
        description: null,
        note: null,
        categoryClientUuid: null,
      })
      resolveCreate({ result: true, data: { id: 100 } })
      await pushing

      const stored = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
      expect(stored?.serverId).toBe(100)
      expect(stored?.amount).toBe(250)
      expect(stored?.syncStatus).toBe('pending_update')
    })

    it('create 送出期間使用者刪除：保留 pending_delete 並帶入 serverId，下一輪才真正刪除', async () => {
      const draft = await createDraftWithAccount()
      let resolveCreate: (value: unknown) => void = () => undefined
      mocks.transactionCreate.mockReturnValue(
        new Promise((resolve) => {
          resolveCreate = resolve
        }),
      )

      const pushing = pushTransactionDraft(draft)
      await vi.waitFor(() => expect(mocks.transactionCreate).toHaveBeenCalled())
      // 模擬使用者在請求途中刪除：刪除是使用者意圖，localRevision 一併 +1（真實路徑見 deleteTransaction）
      await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
        syncStatus: 'pending_delete',
        localRevision: (draft.localRevision ?? 0) + 1,
      })
      resolveCreate({ result: true, data: { id: 100 } })
      await pushing

      const stored = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
      expect(stored?.serverId).toBe(100)
      expect(stored?.syncStatus).toBe('pending_delete')
    })

    it('推送期間沒有被改動：照常標成 synced', async () => {
      const draft = await createDraftWithAccount()
      mocks.transactionCreate.mockResolvedValue({ result: true, data: { id: 100 } })

      await pushTransactionDraft(draft)

      const stored = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
      expect(stored?.syncStatus).toBe('synced')
      expect(stored?.serverId).toBe(100)
    })
  })

  it('pending_create 但轉入帳戶解析失敗（轉入帳戶自己的 push 也失敗）：skip，不呼叫交易 create', async () => {
    const from = await createAccount({
      name: '帳戶A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(from.clientUuid, { serverId: 1 })
    const to = await createAccount({
      name: '帳戶B',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    // to 帳戶尚未有 serverId，resolveAccountServerId 會嘗試立即推送一次；讓那次推送失敗
    // （result:false），模擬「轉入帳戶自己也還沒同步成功」的解析失敗情境。
    mocks.accountCreate.mockResolvedValueOnce({ result: false, message: 'boom' })
    const draft = await createTransaction({
      accountClientUuid: from.clientUuid,
      categoryClientUuid: null,
      transactionType: 'transfer',
      amount: 500,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: to.clientUuid,
    })

    const outcome = await pushTransactionDraft(draft)

    expect(outcome).toBe('skip')
    expect(mocks.transactionCreate).not.toHaveBeenCalled()
  })

  it('pending_update 但尚未有 serverId：skip', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
      syncStatus: 'pending_update',
    })
    const updated = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushTransactionDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.transactionUpdate).not.toHaveBeenCalled()
  })

  it('pending_update 成功', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
      serverId: 40,
      syncStatus: 'pending_update',
      amount: 150,
    })
    const updated = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')
    mocks.transactionUpdate.mockResolvedValue({ result: true, data: { id: 40 } })

    const outcome = await pushTransactionDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.transactionUpdate).toHaveBeenCalledWith(
      40,
      expect.objectContaining({ amount: '150' }),
    )
  })

  it('pending_delete 有 serverId：呼叫 delete 後移除本機紀錄', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
      serverId: 40,
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushTransactionDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.transactionDelete).toHaveBeenCalledWith(40)
    expect(await offlineDb.financeTransactionMirror.get(draft.clientUuid)).toBeUndefined()
  })

  it('pending_delete 收到 2xx＋result:false：保留本機紀錄並回傳 skip', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
      serverId: 40,
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    mocks.transactionDelete.mockResolvedValueOnce({
      result: false,
      message: '後端拒絕刪除',
      data: null,
    })

    const outcome = await pushTransactionDraft(updated)

    expect(outcome).toBe('skip')
    expect(mocks.transactionDelete).toHaveBeenCalledWith(40)
    expect((await offlineDb.financeTransactionMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_delete',
    )
  })

  it('pending_delete 沒有 serverId：直接移除，不呼叫 API', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
      syncStatus: 'pending_delete',
    })
    const updated = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!updated) throw new Error('setup failed')

    const outcome = await pushTransactionDraft(updated)

    expect(outcome).toBe('ok')
    expect(mocks.transactionDelete).not.toHaveBeenCalled()
  })

  it('502 閘道故障：交易草稿回傳 network-down', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.accountCreate.mockResolvedValue({ result: true, data: { id: 1 } })
    mocks.transactionCreate.mockRejectedValueOnce(gatewayDownError(502))

    expect(await pushTransactionDraft(draft)).toBe('network-down')
  })

  it('409（帳戶已封存等業務衝突）：標成 blocked', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.transactionCreate.mockRejectedValueOnce(conflictError())

    const outcome = await pushTransactionDraft(draft)

    expect(outcome).toBe('skip')
    expect((await offlineDb.financeTransactionMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
  })

  it.each([400, 422] as const)('%i 草稿資料錯誤：交易標成 blocked', async (status) => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.transactionCreate.mockRejectedValueOnce(draftValidationError(status))

    expect(await pushTransactionDraft(draft)).toBe('skip')
    expect((await offlineDb.financeTransactionMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
  })

  it('pending_delete 遇到 422：保留刪除意圖並回傳 skip', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, {
      serverId: 40,
      syncStatus: 'pending_delete',
    })
    const pendingDelete = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!pendingDelete) throw new Error('setup failed')
    mocks.transactionDelete.mockRejectedValueOnce(draftValidationError(422))

    expect(await pushTransactionDraft(pendingDelete)).toBe('skip')
    expect((await offlineDb.financeTransactionMirror.get(draft.clientUuid))?.syncStatus).toBe(
      'pending_delete',
    )
  })
})

describe('finance pushQueue: pushAllPendingFinance 依 FK 依賴順序推送 5 個子項目', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('五個子項目都沒有待送出資料時：全部回傳成功，不呼叫任何 API', async () => {
    const result = await pushAllPendingFinance()

    expect(result).toMatchObject({ networkDown: false })
    expect(mocks.accountCreate).not.toHaveBeenCalled()
    expect(mocks.categoryCreate).not.toHaveBeenCalled()
    expect(mocks.budgetCreate).not.toHaveBeenCalled()
    expect(mocks.goalCreate).not.toHaveBeenCalled()
    expect(mocks.transactionCreate).not.toHaveBeenCalled()
  })

  it('分類草稿回 422 時標成 blocked，後續預算佇列仍會推送', async () => {
    const category = await createCategory({
      name: '錯誤分類',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    const budget = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    mocks.categoryCreate.mockRejectedValueOnce(draftValidationError(422))
    mocks.budgetCreate.mockResolvedValueOnce({ result: true, data: { id: 70 } })

    const result = await pushAllPendingFinance()

    expect(result).toMatchObject({ networkDown: false })
    expect((await offlineDb.financeCategoryMirror.get(category.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
    expect(mocks.budgetCreate).toHaveBeenCalledTimes(1)
    expect((await offlineDb.financeBudgetMirror.get(budget.clientUuid))?.syncStatus).toBe('synced')
  })

  it('帳戶推送就先遇到斷線：立刻整批中止，後續分類/預算/目標/交易完全不嘗試', async () => {
    await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    await createCategory({
      name: '飲食',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    mocks.accountCreate.mockRejectedValueOnce(networkDownError())

    const result = await pushAllPendingFinance()

    expect(result).toMatchObject({ networkDown: true })
    expect(mocks.accountCreate).toHaveBeenCalledTimes(1)
    expect(mocks.categoryCreate).not.toHaveBeenCalled()
  })

  it('帳戶／分類都成功、交易推送才遇到斷線：交易之前的子項目都已正常送出', async () => {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 0,
      note: null,
      creditCardSettings: null,
    })
    mocks.accountCreate.mockResolvedValueOnce({ result: true, data: { id: 1 } })
    await offlineDb.financeAccountMirror.update(account.clientUuid, {
      serverId: 1,
      syncStatus: 'synced',
    })
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.transactionCreate.mockRejectedValueOnce(networkDownError())

    const result = await pushAllPendingFinance()

    expect(result).toMatchObject({ networkDown: true })
    expect(mocks.transactionCreate).toHaveBeenCalledTimes(1)
  })
})

describe('finance pushQueue: 封存／重新啟用帳戶與刪除順序', () => {
  const ACCOUNT_INPUT = {
    name: '日常帳戶',
    accountType: 'bank' as const,
    accountNature: 'asset' as const,
    currency: 'TWD',
    initialBalance: 1000,
    note: null,
    creditCardSettings: null,
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
    mocks.accountUpdate.mockResolvedValue({ result: true, data: { id: 5 } })
    mocks.accountClose.mockResolvedValue({ result: true, data: true })
    mocks.accountReactivate.mockResolvedValue({ result: true, data: { id: 5 } })
  })

  async function seedSyncedAccount(overrides: { isClosed?: boolean } = {}): Promise<string> {
    const account = await createAccount(ACCOUNT_INPUT)
    await offlineDb.financeAccountMirror.update(account.clientUuid, {
      serverId: 5,
      syncStatus: 'synced',
      isClosed: overrides.isClosed ?? false,
    })
    return account.clientUuid
  }

  it('本機封存已同步的帳戶：推送時呼叫 /close，而且排在該帳戶的交易之後', async () => {
    const accountUuid = await seedSyncedAccount()
    await createTransaction({
      accountClientUuid: accountUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    mocks.transactionCreate.mockResolvedValue({ result: true, data: { id: 70 } })
    await closeAccount(accountUuid)

    const result = await pushAllPendingFinance()

    expect(result).toMatchObject({ networkDown: false })
    expect(mocks.accountClose).toHaveBeenCalledWith(5, {})
    expect(mocks.transactionCreate.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.accountClose.mock.invocationCallOrder[0]!,
    )
    expect(await getAccountByClientUuid(accountUuid)).toMatchObject({
      isClosed: true,
      syncStatus: 'synced',
    })
  })

  it('本機重新啟用已封存的帳戶：推送時先呼叫 /reactivate 再更新欄位', async () => {
    const accountUuid = await seedSyncedAccount({ isClosed: true })
    await reactivateAccount(accountUuid)

    await pushAllPendingFinance()

    expect(mocks.accountReactivate).toHaveBeenCalledWith(5)
    expect(mocks.accountReactivate.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.accountUpdate.mock.invocationCallOrder[0]!,
    )
    expect(mocks.accountClose).not.toHaveBeenCalled()
    expect(await getAccountByClientUuid(accountUuid)).toMatchObject({
      isClosed: false,
      syncStatus: 'synced',
    })
  })

  it('離線先封存再重新啟用：兩個動作互相抵銷，不呼叫 /close 也不呼叫 /reactivate', async () => {
    const accountUuid = await seedSyncedAccount()
    await closeAccount(accountUuid)
    await reactivateAccount(accountUuid)

    await pushAllPendingFinance()

    expect(mocks.accountClose).not.toHaveBeenCalled()
    expect(mocks.accountReactivate).not.toHaveBeenCalled()
  })

  it('/close 回 404（已在其他裝置封存）：視為完成，不卡住', async () => {
    const accountUuid = await seedSyncedAccount()
    await closeAccount(accountUuid)
    mocks.accountUpdate.mockRejectedValue(notFoundError('找不到該帳戶'))
    mocks.accountClose.mockRejectedValue(notFoundError('找不到該帳戶'))

    const result = await pushAllPendingFinance()

    expect(result).toMatchObject({ networkDown: false })
    expect(await getAccountByClientUuid(accountUuid)).toMatchObject({ syncStatus: 'synced' })
  })

  it('502 閘道故障時保留待推送的封存動作並中止後續推送', async () => {
    const accountUuid = await seedSyncedAccount()
    await closeAccount(accountUuid)
    mocks.accountClose.mockRejectedValueOnce(gatewayDownError(502))

    const result = await pushPendingAccountClosures()

    expect(result).toMatchObject({ networkDown: true })
    expect(await getAccountByClientUuid(accountUuid)).toMatchObject({
      pendingClosedAction: 'close',
      syncStatus: 'pending_update',
    })
  })

  it('500 伺服器錯誤會中止封存佇列並保留待重試狀態', async () => {
    const accountUuid = await seedSyncedAccount()
    await closeAccount(accountUuid)
    const error = new AppError({
      code: 'INTERNAL_SERVER_ERROR',
      handled: true,
      message: '伺服器錯誤',
      status: 500,
    })
    mocks.accountClose.mockRejectedValueOnce(error)

    await expect(pushPendingAccountClosures()).rejects.toBe(error)
    expect(await getAccountByClientUuid(accountUuid)).toMatchObject({
      pendingClosedAction: 'close',
      syncStatus: 'pending_update',
    })
  })

  it.each([400, 422] as const)('/close 回 %i 資料錯誤：帳戶封存標成 blocked', async (status) => {
    const accountUuid = await seedSyncedAccount()
    await closeAccount(accountUuid)
    mocks.accountClose.mockRejectedValueOnce(draftValidationError(status))

    expect(await pushPendingAccountClosures()).toMatchObject({ networkDown: false, undelivered: 1 })
    expect(await getAccountByClientUuid(accountUuid)).toMatchObject({ syncStatus: 'blocked' })
  })

  it('pushAllPendingFinance 彙總未送達筆數並帶出說明；全部送達時不帶說明', async () => {
    const accountUuid = await seedSyncedAccount()
    await closeAccount(accountUuid)
    mocks.accountClose.mockRejectedValueOnce(draftValidationError(422))

    const blocked = await pushAllPendingFinance()

    expect(blocked.networkDown).toBe(false)
    expect(blocked.undelivered).toBeGreaterThanOrEqual(1)
    expect(blocked.notice).toContain(`有 ${blocked.undelivered} 筆異動未能送達伺服器`)

    await offlineDb.financeAccountMirror.clear()
    const clean = await pushAllPendingFinance()
    expect(clean).toMatchObject({ networkDown: false, undelivered: 0 })
    expect(clean.notice).toBeUndefined()
  })

  it('離線刪掉預算、再刪它用到的分類：分類的刪除排在預算刪除之後送出', async () => {
    const category = await createCategory({
      name: '餐飲',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(category.clientUuid, {
      serverId: 30,
      syncStatus: 'synced',
    })
    const budget = await createBudget({
      name: '每月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [{ categoryClientUuid: category.clientUuid, limitAmount: 1000 }],
    })
    await offlineDb.financeBudgetMirror.update(budget.clientUuid, {
      serverId: 40,
      syncStatus: 'synced',
    })
    await deleteBudget(budget.clientUuid)
    await deleteCategory(category.clientUuid)
    mocks.budgetDelete.mockResolvedValue({ result: true, data: true })
    mocks.categoryDelete.mockResolvedValue({ result: true, data: true })

    await pushAllPendingFinance()

    expect(mocks.budgetDelete).toHaveBeenCalledWith(40)
    expect(mocks.categoryDelete).toHaveBeenCalledWith(30)
    expect(mocks.budgetDelete.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.categoryDelete.mock.invocationCallOrder[0]!,
    )
  })

  it('同一帳戶離線刪掉舊目標再建新目標：刪除先送出，建立才不會撞到唯一限制', async () => {
    const accountUuid = await seedSyncedAccount()
    const newGoal = await createGoal({
      name: '新目標',
      targetAmount: 1000,
      linkedAccountClientUuid: accountUuid,
      targetDate: null,
      note: null,
    })
    const oldGoal = await createGoal({
      name: '舊目標',
      targetAmount: 1000,
      linkedAccountClientUuid: accountUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(oldGoal.clientUuid, {
      serverId: 60,
      syncStatus: 'synced',
    })
    await deleteGoal(oldGoal.clientUuid)
    mocks.goalDelete.mockResolvedValue({ result: true, data: true })
    mocks.goalCreate.mockResolvedValue({ result: true, data: { id: 61 } })

    await pushAllPendingFinance()

    expect(mocks.goalDelete).toHaveBeenCalledWith(60)
    expect(mocks.goalCreate).toHaveBeenCalledWith(
      expect.objectContaining({ client_uuid: newGoal.clientUuid }),
    )
    expect(mocks.goalDelete.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.goalCreate.mock.invocationCallOrder[0]!,
    )
  })
})

describe('finance pushQueue: 批次推送逐筆隔離（單筆未預期錯誤不擋後面）', () => {
  const ACCOUNT_INPUT = {
    accountType: 'bank',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 0,
    note: null,
    creditCardSettings: null,
  } as const

  beforeEach(async () => {
    vi.clearAllMocks()
    // clearAllMocks 不清 Once 佇列；重置會被覆寫的 create mock，避免前面測試殘留影響呼叫次數
    for (const m of [
      mocks.accountCreate,
      mocks.categoryCreate,
      mocks.budgetCreate,
      mocks.goalCreate,
      mocks.transactionCreate,
    ])
      m.mockReset()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  it('帳戶：第一筆未預期錯誤，第二筆仍被推送，第一筆維持 pending，迴圈後才 rethrow', async () => {
    const a = await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    const b = await createAccount({ name: 'B', ...ACCOUNT_INPUT })
    const boom = new Error('boom')
    mocks.accountCreate
      .mockRejectedValueOnce(boom)
      .mockResolvedValueOnce({ result: true, data: { id: 2 } })

    await expect(pushAllPendingAccounts()).rejects.toBe(boom)

    expect(mocks.accountCreate).toHaveBeenCalledTimes(2)
    const stored = await offlineDb.financeAccountMirror.toArray()
    const byUuid = new Map(stored.map((r) => [r.clientUuid, r.syncStatus]))
    expect([byUuid.get(a.clientUuid), byUuid.get(b.clientUuid)].sort()).toEqual([
      'pending_create',
      'synced',
    ])
  })

  it('分類：第一筆未預期錯誤，第二筆仍被推送並 rethrow 第一個錯誤', async () => {
    await createCategory({ name: 'A', categoryType: 'expense', parentClientUuid: null } as never)
    await createCategory({ name: 'B', categoryType: 'expense', parentClientUuid: null } as never)
    const boom = new Error('boom')
    mocks.categoryCreate
      .mockRejectedValueOnce(boom)
      .mockResolvedValueOnce({ result: true, data: { id: 2, ...RESPONSE_BASE } })

    await expect(pushAllPendingCategories()).rejects.toBe(boom)

    expect(mocks.categoryCreate).toHaveBeenCalledTimes(2)
  })

  it('預算：第一筆未預期錯誤，第二筆仍被推送並 rethrow', async () => {
    for (const name of ['A', 'B']) {
      await createBudget({
        name,
        periodType: 'monthly',
        billingStartDay: 1,
        totalLimitAmount: null,
        isActive: true,
        items: [],
      })
    }
    const boom = new Error('boom')
    mocks.budgetCreate
      .mockRejectedValueOnce(boom)
      .mockResolvedValueOnce({ result: true, data: { id: 2 } })

    await expect(pushAllPendingBudgets()).rejects.toBe(boom)

    expect(mocks.budgetCreate).toHaveBeenCalledTimes(2)
  })

  it('目標：第一筆未預期錯誤，第二筆仍被推送並 rethrow', async () => {
    const account = await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    for (const name of ['G1', 'G2']) {
      await createGoal({
        name,
        targetAmount: 1000,
        linkedAccountClientUuid: account.clientUuid,
        targetDate: null,
        note: null,
      })
    }
    const boom = new Error('boom')
    mocks.goalCreate
      .mockRejectedValueOnce(boom)
      .mockResolvedValueOnce({ result: true, data: { id: 2 } })

    await expect(pushAllPendingGoals()).rejects.toBe(boom)

    expect(mocks.goalCreate).toHaveBeenCalledTimes(2)
  })

  it('交易：第一筆未預期錯誤，第二筆仍被推送並 rethrow', async () => {
    const account = await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    await offlineDb.financeAccountMirror.update(account.clientUuid, { serverId: 1 })
    for (const amount of [100, 200]) {
      await createTransaction({
        accountClientUuid: account.clientUuid,
        categoryClientUuid: null,
        transactionType: 'expense',
        amount,
        transactionAt: '2026-08-16T00:00:00Z',
        merchant: null,
        description: null,
        note: null,
        transferAccountClientUuid: null,
      })
    }
    const boom = new Error('boom')
    mocks.transactionCreate
      .mockRejectedValueOnce(boom)
      .mockResolvedValueOnce({ result: true, data: { id: 2 } })

    await expect(pushAllPendingTransactions()).rejects.toBe(boom)

    expect(mocks.transactionCreate).toHaveBeenCalledTimes(2)
  })

  it('帳戶：skip 與未預期錯誤混合時，undelivered 仍算入 skip（錯誤優先 rethrow）', async () => {
    await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    await createAccount({ name: 'B', ...ACCOUNT_INPUT })
    await createAccount({ name: 'C', ...ACCOUNT_INPUT })
    const boom = new Error('boom')
    mocks.accountCreate
      .mockRejectedValueOnce(boom)
      .mockRejectedValueOnce(forbiddenError())
      .mockResolvedValueOnce({ result: true, data: { id: 3 } })

    await expect(pushAllPendingAccounts()).rejects.toBe(boom)

    expect(mocks.accountCreate).toHaveBeenCalledTimes(3)
  })

  it('先有單筆錯誤、之後遇到斷線時，仍回傳 networkDown:true 與 undelivered，不 rethrow 蓋掉斷線訊號', async () => {
    await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    await createAccount({ name: 'B', ...ACCOUNT_INPUT })
    mocks.accountCreate
      .mockRejectedValueOnce(new Error('boom'))
      .mockRejectedValueOnce(networkDownError())
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const result = await pushAllPendingAccounts()

    expect(result).toEqual({ networkDown: true, undelivered: 1 })
    warn.mockRestore()
  })

  it('帳戶階段拋錯時，分類／預算／目標／交易階段仍被呼叫，全部跑完後才 rethrow 第一個錯誤', async () => {
    const account = await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    await createCategory({ name: 'C', categoryType: 'expense', parentClientUuid: null } as never)
    await createBudget({
      name: 'B',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: null,
      isActive: true,
      items: [],
    })
    await createGoal({
      name: 'G',
      targetAmount: 1000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: null,
      transactionType: 'expense',
      amount: 100,
      transactionAt: '2026-08-16T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
      transferAccountClientUuid: null,
    })
    const boom = new Error('account boom')
    mocks.accountCreate.mockRejectedValueOnce(boom)
    mocks.categoryCreate.mockResolvedValueOnce({ result: true, data: { id: 5, ...RESPONSE_BASE } })
    mocks.budgetCreate.mockResolvedValueOnce({ result: true, data: { id: 6 } })

    await expect(pushAllPendingFinance()).rejects.toBe(boom)

    expect(mocks.categoryCreate).toHaveBeenCalledTimes(1)
    expect(mocks.budgetCreate).toHaveBeenCalledTimes(1)
    // FK 相依：帳戶沒有 serverId，目標／交易應 skip 而非誤送
    expect(mocks.goalCreate).not.toHaveBeenCalled()
    expect(mocks.transactionCreate).not.toHaveBeenCalled()
  })

  it('前階段失敗後的階段遇到斷線，仍立即回傳 networkDown', async () => {
    await createAccount({ name: 'A', ...ACCOUNT_INPUT })
    await createCategory({ name: 'C', categoryType: 'expense', parentClientUuid: null } as never)
    mocks.accountCreate.mockRejectedValueOnce(new Error('boom'))
    mocks.categoryCreate.mockRejectedValueOnce(networkDownError())
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const result = await pushAllPendingFinance()

    expect(result.networkDown).toBe(true)
    warn.mockRestore()
  })
})

describe('finance pushQueue: 更新、刪除與關聯遺失的邊界', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  async function createQueueDrafts(): Promise<{
    account: FinanceAccountMirrorRecord
    category: FinanceCategoryMirrorRecord
    budget: FinanceBudgetMirrorRecord
    goal: FinanceGoalMirrorRecord
    transaction: FinanceTransactionMirrorRecord
  }> {
    const account = await createAccount({
      name: '日常',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 1000,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, {
      serverId: 7,
      syncStatus: 'synced',
    })
    const category = await createCategory({
      name: '餐飲',
      categoryType: 'expense',
      icon: null,
      color: null,
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
    })
    await offlineDb.financeCategoryMirror.update(category.clientUuid, {
      serverId: 3,
      syncStatus: 'synced',
    })
    const budget = await createBudget({
      name: '日常預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 1000,
      isActive: true,
      items: [{ categoryClientUuid: category.clientUuid, limitAmount: 500 }],
    })
    const goal = await createGoal({
      name: '儲蓄',
      targetAmount: 5000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: '2027-01-01',
      note: '存款',
    })
    const transaction = await createTransaction({
      accountClientUuid: account.clientUuid,
      categoryClientUuid: category.clientUuid,
      transactionType: 'expense',
      amount: 20,
      transactionAt: '2026-10-01T00:00:00Z',
      merchant: '早餐',
      description: '餐費',
      note: '現金',
      transferAccountClientUuid: null,
    })
    return {
      account: { ...account, serverId: 7, syncStatus: 'synced' },
      category: { ...category, serverId: 3, syncStatus: 'synced' },
      budget,
      goal,
      transaction,
    }
  }

  it('分類、預算、目標與交易更新成功：傳送完整更新內容並標記 synced', async () => {
    const drafts = await createQueueDrafts()
    const category = { ...drafts.category, syncStatus: 'pending_update' as const, color: '#123456' }
    const budget = { ...drafts.budget, serverId: 4, syncStatus: 'pending_update' as const }
    const goal = { ...drafts.goal, serverId: 5, syncStatus: 'pending_update' as const }
    const transaction = {
      ...drafts.transaction,
      serverId: 6,
      syncStatus: 'pending_update' as const,
    }
    await offlineDb.financeCategoryMirror.put(category)
    await offlineDb.financeBudgetMirror.put(budget)
    await offlineDb.financeGoalMirror.put(goal)
    await offlineDb.financeTransactionMirror.put(transaction)
    mocks.categoryUpdate.mockResolvedValueOnce({ result: true, data: { id: 3, ...RESPONSE_BASE } })
    mocks.budgetUpdate.mockResolvedValueOnce({ result: true, data: { id: 4 } })
    mocks.goalUpdate.mockResolvedValueOnce({ result: true, data: { id: 5 } })
    mocks.transactionUpdate.mockResolvedValueOnce({ result: true, data: { id: 6 } })
    await expect(pushCategoryDraft(category)).resolves.toBe('ok')
    await expect(pushBudgetDraft(budget)).resolves.toBe('ok')
    await expect(pushGoalDraft(goal)).resolves.toBe('ok')
    await expect(pushTransactionDraft(transaction)).resolves.toBe('ok')
    expect(mocks.categoryUpdate).toHaveBeenCalledWith(3, {
      name: '餐飲',
      icon: null,
      color: '#123456',
      sort_order: 0,
    })
    expect(mocks.budgetUpdate).toHaveBeenCalledWith(
      4,
      expect.objectContaining({
        total_limit_amount: '1000',
        items: [{ category_id: 3, limit_amount: '500' }],
      }),
    )
    expect(mocks.goalUpdate).toHaveBeenCalledWith(
      5,
      expect.objectContaining({
        target_amount: '5000',
        linked_account_id: 7,
        target_date: '2027-01-01',
        note: '存款',
        status: 'active',
      }),
    )
    expect(mocks.transactionUpdate).toHaveBeenCalledWith(6, {
      amount: '20',
      transaction_at: '2026-10-01T00:00:00Z',
      merchant: '早餐',
      description: '餐費',
      note: '現金',
      category_id: 3,
    })
    expect((await offlineDb.financeCategoryMirror.get(category.clientUuid))?.syncStatus).toBe(
      'synced',
    )
    expect((await offlineDb.financeBudgetMirror.get(budget.clientUuid))?.syncStatus).toBe('synced')
    expect((await offlineDb.financeGoalMirror.get(goal.clientUuid))?.syncStatus).toBe('synced')
    expect((await offlineDb.financeTransactionMirror.get(transaction.clientUuid))?.syncStatus).toBe(
      'synced',
    )
  })

  it('更新缺少伺服器 ID 時 skip，不錯送新增或更新 API', async () => {
    const { category, budget, goal, transaction } = await createQueueDrafts()
    await expect(
      pushCategoryDraft({ ...category, serverId: null, syncStatus: 'pending_update' }),
    ).resolves.toBe('skip')
    await expect(
      pushBudgetDraft({ ...budget, serverId: null, syncStatus: 'pending_update' }),
    ).resolves.toBe('skip')
    await expect(
      pushGoalDraft({ ...goal, serverId: null, syncStatus: 'pending_update' }),
    ).resolves.toBe('skip')
    await expect(
      pushTransactionDraft({ ...transaction, serverId: null, syncStatus: 'pending_update' }),
    ).resolves.toBe('skip')
    expect(mocks.categoryUpdate).not.toHaveBeenCalled()
    expect(mocks.budgetUpdate).not.toHaveBeenCalled()
    expect(mocks.goalUpdate).not.toHaveBeenCalled()
    expect(mocks.transactionUpdate).not.toHaveBeenCalled()
  })

  it('更新回應無資料時保留 pending，不誤標為同步成功', async () => {
    const drafts = await createQueueDrafts()
    const account = { ...drafts.account, syncStatus: 'pending_update' as const }
    const category = { ...drafts.category, syncStatus: 'pending_update' as const }
    const budget = {
      ...drafts.budget,
      serverId: 4,
      syncStatus: 'pending_update' as const,
      totalLimitAmount: null,
    }
    const goal = { ...drafts.goal, serverId: 5, syncStatus: 'pending_update' as const }
    const transaction = {
      ...drafts.transaction,
      serverId: 6,
      syncStatus: 'pending_update' as const,
    }
    await offlineDb.financeAccountMirror.put(account)
    await offlineDb.financeCategoryMirror.put(category)
    await offlineDb.financeBudgetMirror.put(budget)
    await offlineDb.financeGoalMirror.put(goal)
    await offlineDb.financeTransactionMirror.put(transaction)
    for (const mock of [
      mocks.accountUpdate,
      mocks.categoryUpdate,
      mocks.budgetUpdate,
      mocks.goalUpdate,
      mocks.transactionUpdate,
    ])
      mock.mockResolvedValueOnce({ result: true, data: null })
    await expect(pushAccountDraft(account)).resolves.toBe('skip')
    await expect(pushCategoryDraft(category)).resolves.toBe('skip')
    await expect(pushBudgetDraft(budget)).resolves.toBe('skip')
    await expect(pushGoalDraft(goal)).resolves.toBe('skip')
    await expect(pushTransactionDraft(transaction)).resolves.toBe('skip')
    expect((await offlineDb.financeGoalMirror.get(goal.clientUuid))?.syncStatus).toBe(
      'pending_update',
    )
    expect((await offlineDb.financeBudgetMirror.get(budget.clientUuid))?.syncStatus).toBe(
      'pending_update',
    )
    expect(mocks.budgetUpdate).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ total_limit_amount: null }),
    )
  })

  it('本機已標記刪除但從未同步的紀錄直接移除，不呼叫刪除 API', async () => {
    const { category, budget, goal, transaction } = await createQueueDrafts()
    await expect(
      pushCategoryDraft({ ...category, serverId: null, syncStatus: 'pending_delete' }),
    ).resolves.toBe('ok')
    await expect(
      pushBudgetDraft({ ...budget, serverId: null, syncStatus: 'pending_delete' }),
    ).resolves.toBe('ok')
    await expect(
      pushGoalDraft({ ...goal, serverId: null, syncStatus: 'pending_delete' }),
    ).resolves.toBe('ok')
    await expect(
      pushTransactionDraft({ ...transaction, serverId: null, syncStatus: 'pending_delete' }),
    ).resolves.toBe('ok')
    expect(await offlineDb.financeCategoryMirror.get(category.clientUuid)).toBeUndefined()
    expect(await offlineDb.financeBudgetMirror.get(budget.clientUuid)).toBeUndefined()
    expect(await offlineDb.financeGoalMirror.get(goal.clientUuid)).toBeUndefined()
    expect(await offlineDb.financeTransactionMirror.get(transaction.clientUuid)).toBeUndefined()
    expect(mocks.categoryDelete).not.toHaveBeenCalled()
    expect(mocks.budgetDelete).not.toHaveBeenCalled()
    expect(mocks.goalDelete).not.toHaveBeenCalled()
    expect(mocks.transactionDelete).not.toHaveBeenCalled()
  })

  it('已同步紀錄誤入佇列一律 skip，不產生 API mutation', async () => {
    const { category, budget, goal, transaction } = await createQueueDrafts()
    await expect(pushCategoryDraft({ ...category, syncStatus: 'synced' })).resolves.toBe('skip')
    await expect(pushBudgetDraft({ ...budget, syncStatus: 'synced' })).resolves.toBe('skip')
    await expect(pushGoalDraft({ ...goal, syncStatus: 'synced' })).resolves.toBe('skip')
    await expect(pushTransactionDraft({ ...transaction, syncStatus: 'synced' })).resolves.toBe(
      'skip',
    )
    for (const mock of [
      mocks.categoryCreate,
      mocks.budgetCreate,
      mocks.goalCreate,
      mocks.transactionCreate,
    ])
      expect(mock).not.toHaveBeenCalled()
  })

  it('更新時關聯分類或帳戶不存在，整筆留待重試且不送出部分 payload', async () => {
    const { budget, goal, transaction } = await createQueueDrafts()
    await expect(
      pushBudgetDraft({
        ...budget,
        serverId: 4,
        syncStatus: 'pending_update',
        items: [{ categoryClientUuid: 'missing', limitAmount: 1 }],
      }),
    ).resolves.toBe('skip')
    await expect(
      pushGoalDraft({
        ...goal,
        serverId: 5,
        syncStatus: 'pending_update',
        linkedAccountClientUuid: 'missing',
      }),
    ).resolves.toBe('skip')
    await expect(
      pushTransactionDraft({
        ...transaction,
        serverId: 6,
        syncStatus: 'pending_update',
        categoryClientUuid: 'missing',
      }),
    ).resolves.toBe('skip')
    await expect(
      pushTransactionDraft({ ...transaction, categoryClientUuid: 'missing' }),
    ).resolves.toBe('skip')
    await expect(
      pushTransactionDraft({ ...transaction, transferAccountClientUuid: 'missing' }),
    ).resolves.toBe('skip')
    expect(mocks.budgetUpdate).not.toHaveBeenCalled()
    expect(mocks.goalUpdate).not.toHaveBeenCalled()
    expect(mocks.transactionUpdate).not.toHaveBeenCalled()
    expect(mocks.transactionCreate).not.toHaveBeenCalled()
  })

  it('帳戶重新啟用遇 404 標 blocked，非衝突例外原樣拋出', async () => {
    const { account } = await createQueueDrafts()
    const draft = {
      ...account,
      syncStatus: 'pending_update' as const,
      pendingClosedAction: 'reactivate' as const,
    }
    await offlineDb.financeAccountMirror.put(draft)
    mocks.accountReactivate.mockRejectedValueOnce(notFoundError('still closed'))
    await expect(pushAccountDraft(draft)).resolves.toBe('skip')
    expect((await offlineDb.financeAccountMirror.get(account.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
    const error = new Error('unexpected')
    mocks.accountReactivate.mockRejectedValueOnce(error)
    await expect(pushAccountDraft(draft)).rejects.toBe(error)
    expect(mocks.accountUpdate).not.toHaveBeenCalled()
  })

  it('帳戶封存前更新遇 404 仍送封存；其他錯誤中止該筆', async () => {
    const { account } = await createQueueDrafts()
    const draft = {
      ...account,
      syncStatus: 'pending_update' as const,
      pendingClosedAction: 'close' as const,
    }
    await offlineDb.financeAccountMirror.put(draft)
    mocks.accountUpdate.mockRejectedValueOnce(notFoundError('closed elsewhere'))
    await expect(pushAccountDraft(draft)).resolves.toBe('ok')
    expect(
      (await offlineDb.financeAccountMirror.get(account.clientUuid))?.pendingClosedAction,
    ).toBe('close')
    const error = new Error('unexpected')
    mocks.accountUpdate.mockRejectedValueOnce(error)
    await expect(pushAccountDraft(draft)).rejects.toBe(error)
  })

  it('同名分類合併需父層相同，清單讀取失敗保留 blocked 供使用者處理', async () => {
    const { category } = await createQueueDrafts()
    const draft = { ...category, serverId: null, syncStatus: 'pending_create' as const }
    await offlineDb.financeCategoryMirror.put(draft)
    mocks.categoryCreate.mockRejectedValue(conflictError())
    mocks.categoryList.mockRejectedValueOnce(new Error('list unavailable'))
    await expect(pushCategoryDraft(draft)).resolves.toBe('skip')
    expect((await offlineDb.financeCategoryMirror.get(category.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
    mocks.categoryList.mockResolvedValueOnce({
      result: true,
      data: {
        items: [
          {
            id: 88,
            name: category.name,
            category_type: category.categoryType,
            is_system: false,
            ...RESPONSE_BASE,
          },
        ],
      },
    })
    await expect(pushCategoryDraft(draft)).resolves.toBe('ok')
    expect(await offlineDb.financeCategoryMirror.get(category.clientUuid)).toMatchObject({
      serverId: 88,
      syncStatus: 'synced',
    })
  })
})

describe('finance pushQueue: pending_update／pending_delete 遇 404 的處理（B-03／X-003）', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  afterEach(async () => {
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeBudgetMirror.clear()
    await offlineDb.financeGoalMirror.clear()
    await offlineDb.financeTransactionMirror.clear()
  })

  async function seedAccount(): Promise<FinanceAccountMirrorRecord> {
    const account = await createAccount({
      name: 'A',
      accountType: 'bank',
      accountNature: 'asset',
      currency: 'TWD',
      initialBalance: 1000,
      note: null,
      creditCardSettings: null,
    })
    await offlineDb.financeAccountMirror.update(account.clientUuid, {
      serverId: 1,
      syncStatus: 'synced',
    })
    return account
  }

  async function seedBudget(syncStatus: 'pending_update' | 'pending_delete') {
    const draft = await createBudget({
      name: '本月預算',
      periodType: 'monthly',
      billingStartDay: 1,
      totalLimitAmount: 10000,
      isActive: true,
      items: [],
    })
    await offlineDb.financeBudgetMirror.update(draft.clientUuid, { serverId: 5, syncStatus })
    const row = await offlineDb.financeBudgetMirror.get(draft.clientUuid)
    if (!row) throw new Error('setup failed')
    return row
  }

  async function seedGoal(syncStatus: 'pending_update' | 'pending_delete') {
    const account = await seedAccount()
    const draft = await createGoal({
      name: '出國基金',
      targetAmount: 50000,
      linkedAccountClientUuid: account.clientUuid,
      targetDate: null,
      note: null,
    })
    await offlineDb.financeGoalMirror.update(draft.clientUuid, { serverId: 8, syncStatus })
    const row = await offlineDb.financeGoalMirror.get(draft.clientUuid)
    if (!row) throw new Error('setup failed')
    return row
  }

  async function seedTransaction(syncStatus: 'pending_update' | 'pending_delete') {
    const account = await seedAccount()
    const draft = await createTransaction({
      accountClientUuid: account.clientUuid,
      transferAccountClientUuid: null,
      categoryClientUuid: null,
      transactionType: 'income',
      amount: 100,
      transactionAt: '2026-01-01T00:00:00Z',
      merchant: null,
      description: null,
      note: null,
    })
    await offlineDb.financeTransactionMirror.update(draft.clientUuid, { serverId: 9, syncStatus })
    const row = await offlineDb.financeTransactionMirror.get(draft.clientUuid)
    if (!row) throw new Error('setup failed')
    return row
  }

  it('預算 pending_update 404 但預算仍存在：標 blocked 保留編輯並 skip', async () => {
    const row = await seedBudget('pending_update')
    mocks.budgetUpdate.mockRejectedValueOnce(notFoundError('找不到分類'))
    mocks.budgetGetById.mockResolvedValueOnce({ result: true, data: { id: 5 } })

    expect(await pushBudgetDraft(row)).toBe('skip')
    expect(mocks.budgetGetById).toHaveBeenCalledWith(5)
    expect((await offlineDb.financeBudgetMirror.get(row.clientUuid))?.syncStatus).toBe('blocked')
  })

  it('目標 pending_update 404 但目標仍存在：標 blocked 保留編輯並 skip', async () => {
    const row = await seedGoal('pending_update')
    mocks.goalUpdate.mockRejectedValueOnce(notFoundError('找不到帳戶'))
    mocks.goalGetById.mockResolvedValueOnce({ result: true, data: { id: 8 } })

    expect(await pushGoalDraft(row)).toBe('skip')
    expect((await offlineDb.financeGoalMirror.get(row.clientUuid))?.syncStatus).toBe('blocked')
  })

  it('交易 pending_update 404 但交易仍存在（引用分類已刪）：標 blocked 保留編輯並 skip', async () => {
    const row = await seedTransaction('pending_update')
    mocks.transactionUpdate.mockRejectedValueOnce(notFoundError('找不到分類'))
    mocks.transactionGetById.mockResolvedValueOnce({ result: true, data: { id: 9 } })

    expect(await pushTransactionDraft(row)).toBe('skip')
    expect((await offlineDb.financeTransactionMirror.get(row.clientUuid))?.syncStatus).toBe(
      'blocked',
    )
  })

  it('交易 pending_update 404 且交易本身也不存在：移除本機紀錄', async () => {
    const row = await seedTransaction('pending_update')
    mocks.transactionUpdate.mockRejectedValueOnce(notFoundError('找不到交易'))
    mocks.transactionGetById.mockRejectedValueOnce(notFoundError('找不到交易'))

    expect(await pushTransactionDraft(row)).toBe('ok')
    expect(await offlineDb.financeTransactionMirror.get(row.clientUuid)).toBeUndefined()
  })

  it('pending_update 404 後確認請求斷線：回 network-down 並保留草稿', async () => {
    const row = await seedTransaction('pending_update')
    mocks.transactionUpdate.mockRejectedValueOnce(notFoundError('找不到分類'))
    mocks.transactionGetById.mockRejectedValueOnce(networkDownError())

    expect(await pushTransactionDraft(row)).toBe('network-down')
    expect((await offlineDb.financeTransactionMirror.get(row.clientUuid))?.syncStatus).toBe(
      'pending_update',
    )
  })

  it('pending_delete 404：不查 GET，直接移除（刪除意圖已達成）', async () => {
    const budget = await seedBudget('pending_delete')
    mocks.budgetDelete.mockRejectedValueOnce(notFoundError('找不到預算'))
    expect(await pushBudgetDraft(budget)).toBe('ok')

    const goal = await seedGoal('pending_delete')
    mocks.goalDelete.mockRejectedValueOnce(notFoundError('找不到目標'))
    expect(await pushGoalDraft(goal)).toBe('ok')

    const tx = await seedTransaction('pending_delete')
    mocks.transactionDelete.mockRejectedValueOnce(notFoundError('找不到交易'))
    expect(await pushTransactionDraft(tx)).toBe('ok')

    expect(mocks.budgetGetById).not.toHaveBeenCalled()
    expect(mocks.goalGetById).not.toHaveBeenCalled()
    expect(mocks.transactionGetById).not.toHaveBeenCalled()
    expect(await offlineDb.financeBudgetMirror.get(budget.clientUuid)).toBeUndefined()
  })
})
