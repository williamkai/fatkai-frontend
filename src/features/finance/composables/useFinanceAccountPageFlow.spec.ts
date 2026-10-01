import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountItem } from '../types'
import { createAccountPayload, createFinanceAccount } from '../test/fixtures'
import {
  useFinanceAccountPageFlow,
  type UseFinanceAccountPageFlowReturn,
} from './useFinanceAccountPageFlow'

const mocks = vi.hoisted(() => ({
  showUnexpectedErrorToast: vi.fn(),
  closeAccount: vi.fn(),
  createAccount: vi.fn(),
  createChildAccountWithTransfer: vi.fn(),
  fetchData: vi.fn(),
  maskAmount: vi.fn((formatted: string) => formatted),
  toggleAmountHidden: vi.fn(),
  updateAccount: vi.fn(),
  useFinanceAccounts: vi.fn(),
  useFinancePrivacy: vi.fn(),
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showUnexpectedErrorToast: mocks.showUnexpectedErrorToast,
}))

vi.mock('./useFinanceAccounts', () => ({
  useFinanceAccounts: mocks.useFinanceAccounts,
}))

vi.mock('./useFinancePrivacy', () => ({
  useFinancePrivacy: mocks.useFinancePrivacy,
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createFlow(
  accounts: AccountItem[] = [createFinanceAccount()],
): UseFinanceAccountPageFlowReturn {
  mocks.useFinanceAccounts.mockReturnValue({
    bookableAccounts: ref(accounts),
    closeAccount: mocks.closeAccount,
    createAccount: mocks.createAccount,
    createChildAccountWithTransfer: mocks.createChildAccountWithTransfer,
    fetchData: mocks.fetchData,
    isLoading: ref(false),
    leafAccounts: ref(accounts),
    list: ref(accounts),
    updateAccount: mocks.updateAccount,
  })
  mocks.useFinancePrivacy.mockReturnValue({
    amountHidden: ref(false),
    maskAmount: mocks.maskAmount,
    toggleAmountHidden: mocks.toggleAmountHidden,
  })
  return useFinanceAccountPageFlow()
}

describe('useFinanceAccountPageFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.closeAccount.mockResolvedValue(true)
    mocks.createAccount.mockResolvedValue(true)
    mocks.createChildAccountWithTransfer.mockResolvedValue(true)
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.updateAccount.mockResolvedValue(true)
  })

  it('新增送出期間忽略重複操作，成功後刷新並重設 Dialog', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createAccount.mockReturnValue(deferred.promise)
    const state = createFlow()
    state.openCreate()

    const payload = createAccountPayload()
    const first = state.handleAccountSubmit(payload)
    const second = state.handleAccountSubmit(payload)

    expect(state.isSubmitting.value).toBe(true)
    expect(mocks.createAccount).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.showDialog.value).toBe(false)
    expect(state.editingItem.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
  })

  it('M-014：編輯送出期間使用者關閉並對別的帳戶開新表單，舊請求成功不能關掉新 Dialog', async () => {
    const deferred = createDeferred<boolean>()
    mocks.updateAccount.mockReturnValue(deferred.promise)
    const first = createFinanceAccount({ id: 1 })
    const second = createFinanceAccount({ id: 2, name: '另一個帳戶' })
    const state = createFlow([first, second])
    state.openEdit(first)

    const submitting = state.handleAccountSubmit({ name: '舊請求' }, first.id)
    state.showDialog.value = false // 使用者按 X 關閉
    state.openEdit(second) // 再對另一個帳戶開新表單
    deferred.resolve(true)
    await submitting

    expect(state.showDialog.value).toBe(true)
    expect(state.editingItem.value).toStrictEqual(second)
  })

  it('M-014：分割子帳送出期間使用者關閉並對別的父帳重開，舊請求成功不能清掉新 Dialog 的父帳', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createChildAccountWithTransfer.mockReturnValue(deferred.promise)
    const parentA = createFinanceAccount({ id: 7, is_leaf: false })
    const parentB = createFinanceAccount({ id: 8, is_leaf: false, name: '父帳 B' })
    const state = createFlow([parentA, parentB])
    state.openPartition(parentA)

    const submitting = state.handlePartitionSubmit({
      name: '子帳 A',
      note: '',
      allocateAmount: '0',
    })
    state.showPartitionDialog.value = false
    state.openPartition(parentB)
    deferred.resolve(true)
    await submitting

    expect(state.showPartitionDialog.value).toBe(true)
    expect(state.parentForPartition.value).toStrictEqual(parentB)
  })

  it('L-011：updateAccount 遇到非預期錯誤（例如 IndexedDB reject）時顯示失敗、保留 Dialog 並解除 loading', async () => {
    const error = new Error('QuotaExceededError')
    mocks.updateAccount.mockRejectedValueOnce(error)
    const account = createFinanceAccount()
    const state = createFlow([account])
    state.openEdit(account)

    await state.handleAccountSubmit({ name: '重試名稱' }, account.id)

    expect(mocks.showUnexpectedErrorToast).toHaveBeenCalledWith(error, '帳戶儲存失敗')
    expect(state.showDialog.value).toBe(true)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('更新失敗時保留編輯目標與 Dialog 供重試', async () => {
    mocks.updateAccount.mockResolvedValueOnce(false)
    const account = createFinanceAccount()
    const state = createFlow([account])
    state.openEdit(account)

    await state.handleAccountSubmit({ name: '重試名稱' }, account.id)

    expect(mocks.updateAccount).toHaveBeenCalledWith(account.id, {
      name: '重試名稱',
    })
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(state.showDialog.value).toBe(true)
    expect(state.editingItem.value).toStrictEqual(account)
    expect(state.isSubmitting.value).toBe(false)
  })

  it('分割子帳期間忽略重複操作，成功後刷新並清空父帳', async () => {
    const deferred = createDeferred<boolean>()
    mocks.createChildAccountWithTransfer.mockReturnValue(deferred.promise)
    const parent = createFinanceAccount({ id: 7, is_leaf: false })
    const state = createFlow([parent])
    state.openPartition(parent)

    const payload = {
      name: '旅遊基金',
      note: '日本',
      allocateAmount: '5000',
    }
    const first = state.handlePartitionSubmit(payload)
    const second = state.handlePartitionSubmit(payload)

    expect(state.isPartitionSubmitting.value).toBe(true)
    expect(mocks.createChildAccountWithTransfer).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(mocks.createChildAccountWithTransfer).toHaveBeenCalledWith({
      parent,
      ...payload,
    })
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.showPartitionDialog.value).toBe(false)
    expect(state.parentForPartition.value).toBeNull()
    expect(state.isPartitionSubmitting.value).toBe(false)
  })

  it('封存期間忽略重複操作，資產父帳可傳轉移目標', async () => {
    const deferred = createDeferred<boolean>()
    mocks.closeAccount.mockReturnValue(deferred.promise)
    const closing = createFinanceAccount({ id: 1, current_balance: 1000 })
    const target = createFinanceAccount({ id: 2, name: '備用帳戶' })
    const state = createFlow([closing, target])
    state.openClose(closing)
    state.closeTransferTargetId.value = 2

    const first = state.submitClose()
    const second = state.submitClose()

    expect(state.isCloseSubmitting.value).toBe(true)
    expect(mocks.closeAccount).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(mocks.closeAccount).toHaveBeenCalledWith(1, 2)
    expect(state.showCloseDialog.value).toBe(false)
    expect(state.closingItem.value).toBeNull()
    expect(state.closeTransferTargetId.value).toBeNull()
    expect(state.isCloseSubmitting.value).toBe(false)
  })

  it('負債封存目標只保留其他負債帳戶，子帳不傳轉移目標', async () => {
    const liabilityParent = createFinanceAccount({
      id: 1,
      account_nature: 'liability',
      account_type: 'credit_card',
    })
    const liabilityChild = createFinanceAccount({
      id: 2,
      account_nature: 'liability',
      account_type: 'credit_card',
      parent_id: 1,
    })
    const otherLiability = createFinanceAccount({
      id: 3,
      account_nature: 'liability',
      account_type: 'loan',
    })
    const asset = createFinanceAccount({ id: 4 })
    const state = createFlow([liabilityParent, liabilityChild, otherLiability, asset])
    state.openClose(liabilityChild)
    state.closeTransferTargetId.value = 3

    expect(state.closeTargetOptions.value.map((option) => option.id)).toEqual([1, 3])
    expect(state.isClosingChild.value).toBe(true)
    expect(state.isClosingLiability.value).toBe(true)
    expect(state.closingParentName.value).toBe('日常帳戶')
    expect(state.showOptionalTransfer.value).toBe(false)

    await state.submitClose()

    expect(mocks.closeAccount).toHaveBeenCalledWith(2, undefined)
  })

  it('資產與負債總額只計頂層 family balance，淨值相減', () => {
    const state = createFlow([
      createFinanceAccount({ id: 1, family_balance: 5000 }),
      createFinanceAccount({ id: 2, parent_id: 1, family_balance: 1000 }),
      createFinanceAccount({
        id: 3,
        account_nature: 'liability',
        family_balance: 1200,
      }),
    ])

    expect(state.totalAssets.value).toBe(5000)
    expect(state.totalLiabilities.value).toBe(1200)
    expect(state.netWorth.value).toBe(3800)
  })
})
