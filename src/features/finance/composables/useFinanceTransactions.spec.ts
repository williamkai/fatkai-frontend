import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { AppError } from '@/core/http/errors'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FinanceAccountMirrorRecord, FinanceTransactionMirrorRecord } from '../offline/types'
import type { CreateTransactionData, TransactionItem } from '../types'
import {
  createFinanceAccount,
  createFinanceTransaction,
  createTransactionPayload,
} from '../test/fixtures'
import { useFinanceTransactions, type UseFinanceTransactionsReturn } from './useFinanceTransactions'

afterEach(async () => {
  vi.restoreAllMocks()
  await offlineDb.financeTransactionMirror.clear()
  await offlineDb.financeAccountMirror.clear()
  await offlineDb.financeCategoryMirror.clear()
})

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  confirmAndDelete: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  getById: vi.fn(),
  reactivate: vi.fn(),
  syncAccountFromServer: vi.fn().mockResolvedValue(undefined),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  useBaseList: vi.fn(),
  warning: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
}))

vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: mocks.shouldUseLocalMirror }),
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('../api', () => ({
  financeAccountAPI: {
    getById: mocks.getById,
    reactivate: mocks.reactivate,
  },
  financeTransactionAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: vi.fn(),
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('../offline/pullSync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../offline/pullSync')>()),
  syncFromServer: mocks.syncAccountFromServer,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

function createArchivedAccountError(): AppError {
  return new AppError({
    code: 'FINANCE_ACCOUNT_ARCHIVED',
    handled: false,
    message: '交易涉及的帳戶不存在或已封存，請先重新啟用所有帳戶',
    status: 409,
  })
}

interface MountedFinanceTransactions {
  state: UseFinanceTransactionsReturn
  unmount: () => void
}

function mountFinanceTransactions(
  transactions: TransactionItem[] = [createFinanceTransaction()],
  fetchListOnMount = false,
): MountedFinanceTransactions {
  mocks.useBaseList.mockReturnValue({
    changePage: vi.fn(),
    fetchData: mocks.fetchData,
    handleSearch: vi.fn(),
    isLoading: ref(false),
    loadError: ref(false),
    list: ref(transactions),
    queryParams: reactive({ page: 1, per_page: 20 }),
    total: ref(transactions.length),
  })
  let captured: UseFinanceTransactionsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceTransactions({ fetchListOnMount })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Transactions composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useFinanceTransactions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    // 這份測試專門測「已同步」路徑（既有 useBaseList 行為）；Local-Only 分支另有 offline/ 底下的測試覆蓋。
    // 本地優先讀取偏好（PWA standalone 等）另外在檔案底部的獨立 describe 覆蓋，這裡固定關閉。
    mocks.shouldUseLocalMirror.value = false
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: { onError?: (err: unknown) => void },
      ): Promise<boolean> => {
        try {
          const outcome = await run()
          if (outcome === false) return false
          ElMessage.success('刪除成功')
          return true
        } catch (err) {
          options.onError?.(err)
          return false
        }
      },
    )
    mocks.create.mockResolvedValue({ result: true, data: createFinanceTransaction() })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.update.mockResolvedValue({ result: true, data: createFinanceTransaction() })
  })

  it('使用 20 筆分頁設定，且只在啟用時於掛載後載入', async () => {
    const { unmount } = mountFinanceTransactions([], true)
    await flushPromises()

    expect(mocks.useBaseList).toHaveBeenCalledWith(
      expect.objectContaining({ list: expect.any(Function) }),
      { page: 1, per_page: 20 },
    )
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('新增與更新成功時回傳 true 並各顯示一次成功訊息', async () => {
    const { state, unmount } = mountFinanceTransactions()
    const createPayload = createTransactionPayload()

    await expect(state.createTransaction(createPayload)).resolves.toBe(true)
    await expect(state.updateTransaction(9, { amount: '150' })).resolves.toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(createPayload)
    expect(mocks.update).toHaveBeenCalledWith(9, { amount: '150' })
    expect(mocks.success).toHaveBeenNthCalledWith(1, '交易新增成功')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '交易更新成功')
    unmount()
  })

  it('新增與更新失敗時回傳 false 並使用正確 fallback', async () => {
    const createError = new Error('Create failed')
    const updateError = new Error('Update failed')
    mocks.create.mockRejectedValueOnce(createError)
    mocks.update.mockRejectedValueOnce(updateError)
    const { state, unmount } = mountFinanceTransactions()

    await expect(state.createTransaction(createTransactionPayload())).resolves.toBe(false)
    await expect(state.updateTransaction(9, { merchant: '重試商家' })).resolves.toBe(false)

    expect(mocks.showComposableApiErrorToast).toHaveBeenNthCalledWith(
      1,
      createError,
      '交易新增失敗',
    )
    expect(mocks.showComposableApiErrorToast).toHaveBeenNthCalledWith(
      2,
      updateError,
      '交易更新失敗',
    )
    unmount()
  })

  it('更新遇帳戶封存衝突時，確認後重新啟用涉及帳戶並提示重試', async () => {
    mocks.update.mockRejectedValueOnce(createArchivedAccountError())
    mocks.confirm.mockResolvedValueOnce(undefined)
    mocks.reactivate.mockResolvedValueOnce({ result: true, data: createFinanceTransaction() })
    const { state, unmount } = mountFinanceTransactions()

    await expect(state.updateTransaction(9, { amount: '150' })).resolves.toBe(false)

    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.stringContaining('日常帳戶'),
      '帳戶已封存',
      expect.any(Object),
    )
    expect(mocks.reactivate).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('已重新啟用 1 個帳戶，請重新嘗試剛才的操作')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('更新遇帳戶封存衝突時，使用者取消確認則不呼叫重新啟用', async () => {
    mocks.update.mockRejectedValueOnce(createArchivedAccountError())
    mocks.confirm.mockRejectedValueOnce('cancel')
    const { state, unmount } = mountFinanceTransactions()

    await expect(state.updateTransaction(9, { amount: '150' })).resolves.toBe(false)

    expect(mocks.reactivate).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    unmount()
  })

  it('刪除遇帳戶封存衝突時，onError 觸發重新啟用流程而非一般錯誤 toast', async () => {
    mocks.delete.mockRejectedValueOnce(createArchivedAccountError())
    mocks.confirm.mockResolvedValueOnce(undefined)
    mocks.reactivate.mockResolvedValueOnce({ result: true, data: createFinanceTransaction() })
    const { state, unmount } = mountFinanceTransactions()

    await state.handleDelete(9)
    await flushPromises()

    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(mocks.reactivate).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('已重新啟用 1 個帳戶，請重新嘗試剛才的操作')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('刪除透過 confirmAndDelete 執行，固定確認文案並保留單一 error owner', async () => {
    const error = new Error('Delete failed')
    mocks.delete.mockRejectedValueOnce(error)
    const { state, unmount } = mountFinanceTransactions()

    await state.handleDelete(9)

    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: '確定要刪除此筆交易記錄嗎？',
        onError: expect.any(Function),
      }),
    )
    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除失敗')
    unmount()
  })

  it('新增與更新的 result=false 回傳 false 且不顯示成功', async () => {
    const failed = { result: false, message: '交易資料無效', data: null }
    mocks.create.mockResolvedValueOnce(failed)
    mocks.update.mockResolvedValueOnce(failed)
    const { state, unmount } = mountFinanceTransactions()

    await expect(state.createTransaction(createTransactionPayload())).resolves.toBe(false)
    await expect(state.updateTransaction(9, { amount: '0' })).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledTimes(2)
    expect(mocks.error).toHaveBeenCalledWith('交易資料無效')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})

function accountMirrorRow(
  overrides: Partial<FinanceAccountMirrorRecord> = {},
): FinanceAccountMirrorRecord {
  return {
    clientUuid: 'acc-1',
    serverId: 7,
    name: '日常帳戶',
    accountType: 'bank',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 1000,
    currentBalance: 1000,
    note: null,
    creditCardSettings: null,
    isClosed: false,
    syncStatus: 'synced',
    ...overrides,
  }
}

function transactionMirrorRow(
  overrides: Partial<FinanceTransactionMirrorRecord> = {},
): FinanceTransactionMirrorRecord {
  return {
    clientUuid: 'tx-1',
    serverId: 5,
    accountClientUuid: 'acc-1',
    categoryClientUuid: null,
    transactionType: 'expense',
    amount: 120,
    transactionAt: '2026-07-25T04:00:00.000Z',
    merchant: '同步後交易',
    description: null,
    note: null,
    transferAccountClientUuid: null,
    syncStatus: 'synced',
    ...overrides,
  }
}

async function waitUntil(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitUntil: condition never became true')
    await flushPromises()
  }
}

describe('useFinanceTransactions（已同步 + 本地優先讀取偏好開啟，例如 PWA standalone）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      await run()
      return true
    })
    mocks.getById.mockResolvedValue({
      result: true,
      data: createFinanceTransaction() as never, // 覆蓋於各測試自行 mockResolvedValue
    })
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    await offlineDb.financeAccountMirror.put(accountMirrorRow())
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
  })

  it('讀取改走本地鏡像 liveQuery，不呼叫 useBaseList 的 fetchData', async () => {
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    const { state, unmount } = mountFinanceTransactions([], true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value[0]?.merchant).toBe('同步後交易')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('日期篩選以台北曆日計算且頭尾都包含，比照後端（台北 7/25 凌晨與中午的交易都算 7/25）', async () => {
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-noon', transactionAt: '2026-07-25T04:00:00.000Z' }),
    )
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-early', transactionAt: '2026-07-24T20:00:00.000Z' }),
    )
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-before', transactionAt: '2026-07-24T15:00:00.000Z' }),
    )
    const { state, unmount } = mountFinanceTransactions([], true)
    await waitUntil(() => state.list.value.length === 3)

    state.queryParams.start_date = '2026-07-25'
    state.queryParams.end_date = '2026-07-25'
    state.handleSearch()
    await flushPromises()

    expect(state.list.value.map((t) => t.client_uuid).sort()).toEqual(['tx-early', 'tx-noon'])
    unmount()
  })

  it('帳戶已封存的提示：重新啟用時送出伺服器 id（不是本機合成 id），成功後寫回本機鏡像', async () => {
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    mocks.update.mockRejectedValueOnce(createArchivedAccountError())
    mocks.confirm.mockResolvedValueOnce(undefined)
    mocks.reactivate.mockResolvedValueOnce({
      result: true,
      data: createFinanceAccount({ id: 7, client_uuid: 'acc-1', name: '日常帳戶' }),
    })
    const { state, unmount } = mountFinanceTransactions([], true)
    await waitUntil(() => state.list.value.length > 0)

    await state.updateTransaction(localIdFromClientUuid('tx-1'), { amount: '150' })

    expect(mocks.reactivate).toHaveBeenCalledWith(7)
    expect(mocks.success).toHaveBeenCalledWith('已重新啟用 1 個帳戶，請重新嘗試剛才的操作')
    unmount()
  })

  it('pending_delete 的交易（已同步過但還沒真的推送刪除）不會出現在清單中', async () => {
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-deleted', syncStatus: 'pending_delete' }),
    )
    const { state, unmount } = mountFinanceTransactions([], true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value).toHaveLength(1)
    expect(state.list.value[0]?.client_uuid).toBe('tx-1')
    unmount()
  })

  it('新增成功後直接把 API 回應寫入本機鏡像，並額外刷新涉及帳戶的最新餘額', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceTransaction({
        id: 9,
        client_uuid: 'server-created-1',
        account_id: 7,
        category_id: null,
        category: null,
      }),
    })
    mocks.getById.mockResolvedValue({
      result: true,
      data: { ...createFinanceAccount(), id: 7, client_uuid: 'acc-1', current_balance: 880 },
    })
    const { state, unmount } = mountFinanceTransactions()

    // account_id 要用本地帳戶的合成 id（見 mirrorToItem），不是伺服器 id 7；
    // createTransaction 內部要先換回 7 才能打 API。
    await expect(
      state.createTransaction({
        ...createTransactionPayload(),
        account_id: localIdFromClientUuid('acc-1'),
        category_id: undefined,
      }),
    ).resolves.toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ account_id: 7 }))
    const stored = await offlineDb.financeTransactionMirror.get('server-created-1')
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(9)
    expect(mocks.getById).toHaveBeenCalledWith(7)
    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.currentBalance).toBe(880)
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('更新成功後直接把 API 回應寫入本機鏡像', async () => {
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-9', serverId: 9 }),
    )
    mocks.update.mockResolvedValue({
      result: true,
      data: createFinanceTransaction({
        id: 9,
        client_uuid: 'tx-9',
        account_id: 7,
        category_id: null,
        category: null,
        amount: 200,
      }),
    })
    const { state, unmount } = mountFinanceTransactions()

    const localId = localIdFromClientUuid('tx-9')
    await expect(state.updateTransaction(localId, { amount: '200' })).resolves.toBe(true)

    expect(mocks.update).toHaveBeenCalledWith(9, { amount: '200' })
    expect((await offlineDb.financeTransactionMirror.get('tx-9'))?.amount).toBe(200)
    unmount()
  })

  it('交易新增成功但帳戶餘額刷新失敗：仍回傳成功，並提示餘額尚未更新', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceTransaction({
        id: 9,
        client_uuid: 'server-created-3',
        account_id: 7,
        category_id: null,
        category: null,
      }),
    })
    mocks.getById.mockRejectedValue(new Error('network'))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountFinanceTransactions()

    await expect(
      state.createTransaction({
        ...createTransactionPayload(),
        account_id: localIdFromClientUuid('acc-1'),
        category_id: undefined,
      }),
    ).resolves.toBe(true)

    expect(mocks.warning).toHaveBeenCalledWith('交易已儲存，但帳戶餘額尚未更新，稍後同步後會修正')
    expect(await offlineDb.financeTransactionMirror.get('server-created-3')).toBeDefined()
    vi.restoreAllMocks()
    unmount()
  })

  it('交易更新回應等待期間這筆被刪除，回應晚到時不會讓它復活', async () => {
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-9', serverId: 9 }),
    )
    let resolveResponse: (value: unknown) => void = () => undefined
    mocks.update.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveResponse = resolve
      }),
    )
    const { state, unmount } = mountFinanceTransactions()

    const updating = state.updateTransaction(localIdFromClientUuid('tx-9'), { amount: '200' })
    await vi.waitFor(() => expect(mocks.update).toHaveBeenCalled())
    await offlineDb.financeTransactionMirror.delete('tx-9')
    resolveResponse({
      result: true,
      data: createFinanceTransaction({
        id: 9,
        client_uuid: 'tx-9',
        account_id: 7,
        category_id: null,
        category: null,
        amount: 200,
      }),
    })
    await updating

    expect(await offlineDb.financeTransactionMirror.get('tx-9')).toBeUndefined()
    unmount()
  })

  it('交易寫入後刷新帳戶餘額只更新餘額，不蓋掉帳戶尚未推送的本機編輯', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({
        clientUuid: 'acc-1',
        serverId: 7,
        name: '本機改過的名字',
        currentBalance: 100,
        syncStatus: 'pending_update',
      }),
    )
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceTransaction({
        id: 9,
        client_uuid: 'server-created-2',
        account_id: 7,
        category_id: null,
        category: null,
      }),
    })
    mocks.getById.mockResolvedValue({
      result: true,
      data: {
        ...createFinanceAccount(),
        id: 7,
        client_uuid: 'acc-1',
        name: '伺服器舊名字',
        current_balance: 880,
      },
    })
    const { state, unmount } = mountFinanceTransactions()

    await state.createTransaction({
      ...createTransactionPayload(),
      account_id: localIdFromClientUuid('acc-1'),
      category_id: undefined,
    })

    expect(await offlineDb.financeAccountMirror.get('acc-1')).toMatchObject({
      name: '本機改過的名字',
      currentBalance: 880,
      syncStatus: 'pending_update',
    })
    unmount()
  })

  it('刪除成功後直接從本機鏡像移除，並刷新涉及帳戶的最新餘額', async () => {
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-9', serverId: 9 }),
    )
    const { state, unmount } = mountFinanceTransactions()

    const localId = localIdFromClientUuid('tx-9')
    await state.handleDelete(localId)

    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(await offlineDb.financeTransactionMirror.get('tx-9')).toBeUndefined()
    expect(mocks.getById).toHaveBeenCalledWith(7)
    unmount()
  })

  it('更新／刪除時若合成 id 對應不到已同步的本地交易，不打 API', async () => {
    const { state, unmount } = mountFinanceTransactions()

    await expect(state.updateTransaction(999999, { amount: '10' })).resolves.toBe(false)
    await state.handleDelete(999999)

    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.delete).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useFinanceTransactions（Local-Only 模式）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = false
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: { onError?: (err: unknown) => void },
      ): Promise<boolean> => {
        try {
          const outcome = await run()
          if (outcome === false) return false
          ElMessage.success('刪除成功')
          return true
        } catch (err) {
          options.onError?.(err)
          return false
        }
      },
    )
    await offlineDb.financeTransactionMirror.clear()
    await offlineDb.financeAccountMirror.clear()
    await offlineDb.financeCategoryMirror.clear()
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    // 使用者主動關閉同步 → local_only_by_choice，isLocalOnly 為 true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
  })

  it('舊雜湊會撞號的兩筆交易：依畫面 id 刪除的是正確那一筆', async () => {
    const first = 'a70fc76f-b867-442c-8ae1-90eb7b4cab43'
    const second = '6037e242-b105-4b9c-92e4-27706f783d64'
    await offlineDb.financeAccountMirror.put(accountMirrorRow({ serverId: null }))
    await offlineDb.financeTransactionMirror.bulkPut([
      transactionMirrorRow({ clientUuid: first, serverId: null, syncStatus: 'pending_create' }),
      transactionMirrorRow({ clientUuid: second, serverId: null, syncStatus: 'pending_create' }),
    ])
    const { state, unmount } = mountFinanceTransactions([], true)

    // 主鍵排序下 second 在前，舊雜湊會先比對到它而刪錯筆
    await state.handleDelete(localIdFromClientUuid(first))

    expect(await offlineDb.financeTransactionMirror.get(first)).toBeUndefined()
    expect(await offlineDb.financeTransactionMirror.get(second)).not.toBeUndefined()
    unmount()
  })

  async function seedArchivedAccountTransaction(): Promise<number> {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ isClosed: true, serverId: null, syncStatus: 'pending_create' }),
    )
    await offlineDb.financeTransactionMirror.put(
      transactionMirrorRow({ clientUuid: 'tx-1', serverId: null, syncStatus: 'pending_create' }),
    )
    return localIdFromClientUuid('tx-1')
  }

  it('刪除交易時帳戶已封存：比照線上流程詢問是否重新啟用，確認後在本機重新啟用帳戶', async () => {
    const localId = await seedArchivedAccountTransaction()
    mocks.confirm.mockResolvedValueOnce('confirm')
    const { state, unmount } = mountFinanceTransactions([], true)

    await state.handleDelete(localId)
    await waitUntil(() => mocks.success.mock.calls.length > 0)

    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.stringContaining('日常帳戶'),
      '帳戶已封存',
      expect.any(Object),
    )
    const account = await offlineDb.financeAccountMirror.get('acc-1')
    expect(account?.isClosed).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith(
      '已重新啟用 1 個帳戶（本機儲存，未同步），請重新嘗試剛才的操作',
    )
    // 交易本身不自動刪除，由使用者重試，比照線上 409 流程
    expect(await offlineDb.financeTransactionMirror.get('tx-1')).not.toBeUndefined()
    unmount()
  })

  it('更新交易時帳戶已封存：確認後在本機重新啟用帳戶', async () => {
    const localId = await seedArchivedAccountTransaction()
    mocks.confirm.mockResolvedValueOnce('confirm')
    const { state, unmount } = mountFinanceTransactions([], true)

    await expect(state.updateTransaction(localId, { amount: '20' })).resolves.toBe(false)

    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.isClosed).toBe(false)
    unmount()
  })

  it('帳戶已封存且使用者取消：帳戶維持封存，不顯示錯誤', async () => {
    const localId = await seedArchivedAccountTransaction()
    mocks.confirm.mockRejectedValueOnce('cancel')
    const { state, unmount } = mountFinanceTransactions([], true)

    await state.handleDelete(localId)
    await waitUntil(() => mocks.confirm.mock.calls.length > 0)
    await flushPromises()

    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.isClosed).toBe(true)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(await offlineDb.financeTransactionMirror.get('tx-1')).not.toBeUndefined()
    unmount()
  })

  it('重新啟用時已有同名的使用中帳戶：比照後端拒絕並提示，帳戶維持封存', async () => {
    const localId = await seedArchivedAccountTransaction()
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ clientUuid: 'acc-2', isClosed: false, serverId: null }),
    )
    mocks.confirm.mockResolvedValueOnce('confirm')
    const { state, unmount } = mountFinanceTransactions([], true)

    await state.handleDelete(localId)
    await waitUntil(() => mocks.error.mock.calls.length > 0)

    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.isClosed).toBe(true)
    expect(mocks.error).toHaveBeenCalledWith('已有名稱為「日常帳戶」的帳戶')
    unmount()
  })
})

describe('useFinanceTransactions 的本機 CRUD 與鏡像轉帳', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = false
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
    await offlineDb.financeAccountMirror.bulkPut([
      accountMirrorRow(),
      accountMirrorRow({ clientUuid: 'acc-2', serverId: 8, currentBalance: 200 }),
    ])
    await offlineDb.financeCategoryMirror.put({
      clientUuid: 'cat-1',
      serverId: 3,
      name: '餐飲',
      categoryType: 'expense',
      icon: null,
      color: null,
      isSystem: false,
      syncStatus: 'synced',
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })
    mocks.confirmAndDelete.mockImplementation(
      async (
        run: () => Promise<boolean | void>,
        options: { onError?: (error: unknown) => void },
      ): Promise<boolean> => {
        try {
          return (await run()) !== false
        } catch (error: unknown) {
          options.onError?.(error)
          return false
        }
      },
    )
  })

  function localPayload(overrides: Partial<CreateTransactionData> = {}): CreateTransactionData {
    return {
      account_id: localIdFromClientUuid('acc-1'),
      category_id: localIdFromClientUuid('cat-1'),
      transaction_type: 'expense',
      amount: '0.01',
      transaction_at: '2026-07-25T04:00:00Z',
      ...overrides,
    }
  }

  it('本機篩選父分類時包含子分類的交易，篩選子分類只含自己', async () => {
    await offlineDb.financeCategoryMirror.put({
      clientUuid: 'cat-child',
      serverId: null,
      name: '早餐',
      categoryType: 'expense',
      icon: null,
      color: null,
      isSystem: false,
      syncStatus: 'synced',
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: 'cat-1',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })
    const { state, unmount } = mountFinanceTransactions([], true)
    await state.createTransaction(localPayload())
    await state.createTransaction(
      localPayload({
        category_id: localIdFromClientUuid('cat-child'),
        transaction_at: '2026-07-26T04:00:00Z',
      }),
    )
    await vi.waitFor(() => expect(state.total.value).toBe(2))

    state.queryParams.category_id = localIdFromClientUuid('cat-1')
    await vi.waitFor(() => expect(state.total.value).toBe(2))
    state.queryParams.category_id = localIdFromClientUuid('cat-child')
    await vi.waitFor(() => expect(state.total.value).toBe(1))
    unmount()
  })

  it('include_child_categories=false 時，本機篩選父分類只含掛在父分類本身的交易', async () => {
    await offlineDb.financeCategoryMirror.put({
      clientUuid: 'cat-child',
      serverId: null,
      name: '早餐',
      categoryType: 'expense',
      icon: null,
      color: null,
      isSystem: false,
      syncStatus: 'synced',
      sortOrder: 0,
      parentServerId: null,
      parentClientUuid: 'cat-1',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })
    const { state, unmount } = mountFinanceTransactions([], true)
    await state.createTransaction(localPayload())
    await state.createTransaction(
      localPayload({
        category_id: localIdFromClientUuid('cat-child'),
        transaction_at: '2026-07-26T04:00:00Z',
      }),
    )
    await vi.waitFor(() => expect(state.total.value).toBe(2))

    state.queryParams.category_id = localIdFromClientUuid('cat-1')
    state.queryParams.include_child_categories = false
    await vi.waitFor(() => expect(state.total.value).toBe(1))
    unmount()
  })

  it('本機支出新增、更新與刪除會持久化並正確回滾帳戶餘額', async () => {
    const { state, unmount } = mountFinanceTransactions([], true)
    await expect(state.createTransaction(localPayload())).resolves.toBe(true)
    const created = (await offlineDb.financeTransactionMirror.toArray())[0]
    if (!created) throw new Error('Expected a persisted transaction')
    expect(created).toMatchObject({
      amount: 0.01,
      merchant: null,
      description: null,
      note: null,
      syncStatus: 'pending_create',
    })
    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.currentBalance).toBe(999.99)
    const id = localIdFromClientUuid(created.clientUuid)
    await expect(
      state.updateTransaction(id, {
        amount: '20.25',
        transaction_at: '2026-07-26T04:00:00Z',
        merchant: '早餐店',
        description: '早餐',
        note: '現金',
        category_id: localIdFromClientUuid('cat-1'),
      }),
    ).resolves.toBe(true)
    expect(await offlineDb.financeTransactionMirror.get(created.clientUuid)).toMatchObject({
      amount: 20.25,
      transactionAt: '2026-07-26T04:00:00Z',
      merchant: '早餐店',
      description: '早餐',
      note: '現金',
      categoryClientUuid: 'cat-1',
    })
    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.currentBalance).toBe(979.75)
    await expect(state.updateTransaction(id, { note: '' })).resolves.toBe(true)
    expect(await offlineDb.financeTransactionMirror.get(created.clientUuid)).toMatchObject({
      amount: 20.25,
      merchant: '早餐店',
      categoryClientUuid: 'cat-1',
      note: '',
    })
    await expect(state.updateTransaction(id, { merchant: '', description: '' })).resolves.toBe(true)
    expect(await offlineDb.financeTransactionMirror.get(created.clientUuid)).toMatchObject({
      categoryClientUuid: 'cat-1',
      merchant: '',
      description: '',
    })
    await state.handleDelete(id)
    expect(await offlineDb.financeTransactionMirror.get(created.clientUuid)).toBeUndefined()
    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.currentBalance).toBe(1000)
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
  })

  it('本機轉帳同時改變兩帳戶餘額；缺帳戶與同帳戶轉帳不會寫入', async () => {
    const { state, unmount } = mountFinanceTransactions()
    await expect(state.createTransaction(localPayload({ account_id: -999 }))).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到該帳戶')
    await expect(
      state.createTransaction(
        localPayload({
          transaction_type: 'transfer',
          category_id: null,
          transfer_account_id: localIdFromClientUuid('acc-1'),
        }),
      ),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('轉帳來源與目標帳戶不可相同')
    await expect(
      state.createTransaction(
        localPayload({
          transaction_type: 'transfer',
          category_id: null,
          transfer_account_id: localIdFromClientUuid('acc-2'),
          amount: '100',
          merchant: '轉帳',
          description: '儲蓄',
          note: '跨帳戶',
        }),
      ),
    ).resolves.toBe(true)
    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.currentBalance).toBe(900)
    expect((await offlineDb.financeAccountMirror.get('acc-2'))?.currentBalance).toBe(300)
    expect((await offlineDb.financeTransactionMirror.toArray())[0]).toMatchObject({
      transferAccountClientUuid: 'acc-2',
      merchant: '轉帳',
      description: '儲蓄',
      note: '跨帳戶',
    })
    unmount()
  })

  it('不存在的交易不修改資料、不開啟刪除確認', async () => {
    const { state, unmount } = mountFinanceTransactions()
    await expect(state.updateTransaction(-999, { amount: '20' })).resolves.toBe(false)
    await state.handleDelete(-999)
    expect(mocks.error).toHaveBeenCalledWith('找不到該交易記錄')
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
    unmount()
  })

  it('本機分類不符的更新會保留原交易與餘額，刪除儲存失敗由確認流程回饋', async () => {
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    await offlineDb.financeCategoryMirror.update('cat-1', { categoryType: 'income' })
    const { state, unmount } = mountFinanceTransactions()
    const id = localIdFromClientUuid('tx-1')
    await expect(
      state.updateTransaction(id, { category_id: localIdFromClientUuid('cat-1') }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('分類類型與交易類型不符，請重新選擇分類')
    expect((await offlineDb.financeTransactionMirror.get('tx-1'))?.categoryClientUuid).toBeNull()
    vi.spyOn(offlineDb.financeTransactionMirror, 'update').mockRejectedValueOnce(
      new Error('disk full'),
    )
    await state.handleDelete(id)
    expect(mocks.error).toHaveBeenLastCalledWith('disk full')
    expect((await offlineDb.financeAccountMirror.get('acc-1'))?.currentBalance).toBe(1000)
    unmount()
  })

  it('鏡像的帳戶、分類、類型篩選與分頁影響畫面與總數', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await offlineDb.financeTransactionMirror.bulkPut([
      transactionMirrorRow({ clientUuid: 'tx-a', categoryClientUuid: 'cat-1' }),
      transactionMirrorRow({
        clientUuid: 'tx-b',
        categoryClientUuid: 'cat-1',
        transactionAt: '2026-07-26T04:00:00Z',
      }),
      transactionMirrorRow({
        clientUuid: 'tx-c',
        accountClientUuid: 'acc-2',
        transactionType: 'income',
      }),
    ])
    const { state, unmount } = mountFinanceTransactions()
    await waitUntil(() => state.total.value === 3)
    state.queryParams.account_id = localIdFromClientUuid('acc-1')
    state.queryParams.category_id = localIdFromClientUuid('cat-1')
    state.queryParams.transaction_type = 'expense'
    state.queryParams.per_page = 1
    expect(state.total.value).toBe(2)
    expect(state.list.value[0]?.client_uuid).toBe('tx-b')
    state.changePage(2)
    expect(state.list.value[0]?.client_uuid).toBe('tx-a')
    state.handleSearch()
    expect(state.queryParams.page).toBe(1)
    expect(state.loadError.value).toBe(false)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('鏡像轉帳新增、更新與刪除皆使用伺服器 ID 並刷新兩邊帳戶餘額', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const transaction = createFinanceTransaction({
      id: 5,
      client_uuid: 'tx-1',
      account_id: 7,
      category_id: 3,
      transaction_type: 'transfer',
      transfer_account_id: 8,
      transfer_account: { id: 8, name: '轉入', account_type: 'bank', currency: 'TWD' },
    })
    mocks.create.mockResolvedValueOnce({ result: true, data: transaction })
    mocks.update.mockResolvedValueOnce({ result: true, data: { ...transaction, amount: 200 } })
    mocks.delete.mockResolvedValueOnce({ result: true })
    mocks.getById.mockImplementation(async (id: number) => ({
      result: true,
      data: createFinanceAccount({
        id,
        client_uuid: id === 7 ? 'acc-1' : 'acc-2',
        current_balance: id === 7 ? 800 : 400,
      }),
    }))
    const { state, unmount } = mountFinanceTransactions()
    await expect(
      state.createTransaction(
        localPayload({
          transaction_type: 'transfer',
          transfer_account_id: localIdFromClientUuid('acc-2'),
        }),
      ),
    ).resolves.toBe(true)
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ account_id: 7, category_id: 3, transfer_account_id: 8 }),
    )
    await expect(
      state.updateTransaction(localIdFromClientUuid('tx-1'), {
        amount: '200',
        category_id: localIdFromClientUuid('cat-1'),
      }),
    ).resolves.toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(5, { amount: '200', category_id: 3 })
    await state.handleDelete(localIdFromClientUuid('tx-1'))
    expect(mocks.delete).toHaveBeenCalledWith(5)
    expect(await offlineDb.financeTransactionMirror.get('tx-1')).toBeUndefined()
    expect(mocks.getById.mock.calls.map((call: number[]) => call[0])).toEqual([7, 8, 7, 8, 7, 8])
    unmount()
  })

  it('鏡像參照尚未同步時阻止新增與更新，空分類可直接傳給 API', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    const { state, unmount } = mountFinanceTransactions()
    await expect(state.createTransaction(localPayload({ account_id: -999 }))).resolves.toBe(false)
    await offlineDb.financeCategoryMirror.update('cat-1', { serverId: null })
    await expect(state.createTransaction(localPayload())).resolves.toBe(false)
    await expect(
      state.updateTransaction(localIdFromClientUuid('tx-1'), {
        category_id: localIdFromClientUuid('cat-1'),
      }),
    ).resolves.toBe(false)
    await expect(
      state.createTransaction(localPayload({ category_id: null, transfer_account_id: -999 })),
    ).resolves.toBe(false)
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
  })

  it('線上新增例外與空回應、刪除失敗各保留正確錯誤回饋', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const error = new Error('network')
    mocks.create.mockRejectedValueOnce(error).mockResolvedValueOnce({ result: true, data: null })
    mocks.update.mockResolvedValueOnce({ result: true, data: null })
    mocks.delete.mockResolvedValueOnce({ result: false })
    const { state, unmount } = mountFinanceTransactions()
    await expect(state.createTransaction(createTransactionPayload())).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '交易新增失敗')
    await expect(state.createTransaction(createTransactionPayload())).resolves.toBe(false)
    await expect(state.updateTransaction(9, {})).resolves.toBe(false)
    await state.handleDelete(9)
    expect(mocks.error.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      '交易新增失敗',
      '交易更新失敗',
      '刪除失敗',
    ])
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it.each(['close', new Error('dialog failed')])(
    '封存帳戶確認未成功（%s）不執行重新啟用',
    async (reason: string | Error) => {
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
      mocks.update.mockRejectedValueOnce(createArchivedAccountError())
      mocks.confirm.mockRejectedValueOnce(reason)
      const { state, unmount } = mountFinanceTransactions()
      await expect(state.updateTransaction(9, { amount: '20' })).resolves.toBe(false)
      expect(mocks.reactivate).not.toHaveBeenCalled()
      if (reason instanceof Error)
        expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
          reason,
          '確認視窗發生非預期錯誤',
        )
      else expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
      unmount()
    },
  )

  it('重新啟用多個帳戶全部失敗時提示使用者確認交易資訊', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    mocks.update.mockRejectedValueOnce(createArchivedAccountError())
    mocks.confirm.mockResolvedValueOnce(undefined)
    mocks.reactivate
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ result: false })
    const { state, unmount } = mountFinanceTransactions([
      createFinanceTransaction({
        transfer_account_id: 2,
        transfer_account: { id: 2, name: '轉入帳戶', account_type: 'bank', currency: 'TWD' },
      }),
    ])
    await expect(state.updateTransaction(9, { amount: '20' })).resolves.toBe(false)
    expect(mocks.reactivate.mock.calls).toEqual([[1], [2]])
    expect(mocks.error).toHaveBeenCalledWith('找不到需要重新啟用的帳戶，請確認交易資訊')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
  it('本機儲存的非 Error 失敗也有新增、更新與刪除 fallback', async () => {
    const { state, unmount } = mountFinanceTransactions()
    vi.spyOn(offlineDb.financeTransactionMirror, 'put').mockRejectedValueOnce('disk full')
    await expect(state.createTransaction(localPayload())).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('交易新增失敗')
    await offlineDb.financeTransactionMirror.put(transactionMirrorRow())
    vi.spyOn(offlineDb.financeTransactionMirror, 'put').mockRejectedValueOnce('disk full')
    await expect(
      state.updateTransaction(localIdFromClientUuid('tx-1'), { note: '未存入' }),
    ).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('交易更新失敗')
    vi.spyOn(offlineDb.financeTransactionMirror, 'update').mockRejectedValueOnce('disk full')
    await state.handleDelete(localIdFromClientUuid('tx-1'))
    expect(mocks.error).toHaveBeenLastCalledWith('刪除失敗')
    unmount()
  })

  it.each(['帳戶查詢失敗', ''])(
    '交易已成功但餘額 API result=false（%s）會排程修復且保留成功結果',
    async (message: string) => {
      mocks.shouldUseLocalMirror.value = true
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
      const errorLog = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      mocks.create.mockResolvedValueOnce({
        result: true,
        data: createFinanceTransaction({ account_id: 7, category_id: null, category: null }),
      })
      mocks.getById.mockResolvedValueOnce({ result: false, message })
      mocks.syncAccountFromServer.mockRejectedValueOnce(new Error('repair offline'))
      const { state, unmount } = mountFinanceTransactions()
      await expect(state.createTransaction(localPayload())).resolves.toBe(true)
      expect(mocks.warning).toHaveBeenCalledWith('交易已儲存，但帳戶餘額尚未更新，稍後同步後會修正')
      expect(mocks.syncAccountFromServer).toHaveBeenCalledTimes(1)
      expect(errorLog).toHaveBeenCalledWith(
        expect.stringContaining('帳戶餘額刷新失敗'),
        expect.any(Error),
      )
      unmount()
    },
  )

  it('鏡像的分類 ID 無法解析時不送出，餘額查詢可以補回遺失的帳戶快照', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const { state, unmount } = mountFinanceTransactions()
    await expect(state.createTransaction(localPayload({ category_id: -999 }))).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('找不到該分類或尚未完成同步，請稍後再試')
    mocks.create.mockImplementationOnce(async () => {
      await offlineDb.financeAccountMirror.delete('acc-1')
      return {
        result: true,
        data: createFinanceTransaction({ account_id: 7, category_id: null, category: null }),
      }
    })
    mocks.getById.mockResolvedValueOnce({
      result: true,
      data: createFinanceAccount({ id: 7, client_uuid: 'acc-1', current_balance: 880 }),
    })
    await expect(state.createTransaction(localPayload({ category_id: null }))).resolves.toBe(true)
    expect(await offlineDb.financeAccountMirror.get('acc-1')).toMatchObject({
      currentBalance: 880,
      syncStatus: 'synced',
    })
    unmount()
  })

  it('切回線上後補抓清單並恢復線上分頁與 loading 狀態', async () => {
    const { state, unmount } = mountFinanceTransactions([], true)
    await waitUntil(() => !state.isLoading.value)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await flushPromises()
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    const base = mocks.useBaseList.mock.results.slice(-1)[0]?.value as {
      handleSearch: () => void
      changePage: (page: number) => void
    }
    state.handleSearch()
    state.changePage(3)
    expect(base.handleSearch).toHaveBeenCalledTimes(1)
    expect(base.changePage).toHaveBeenCalledWith(3)
    expect(state.list.value).toEqual([])
    expect(state.isLoading.value).toBe(false)
    expect(state.loadError.value).toBe(false)
    unmount()
  })

  it('線上封存衝突找不到畫面交易時，更新與刪除都回到一般錯誤 owner', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const error = createArchivedAccountError()
    mocks.update.mockRejectedValueOnce(error)
    mocks.delete.mockRejectedValueOnce(error)
    const { state, unmount } = mountFinanceTransactions([])
    await expect(state.updateTransaction(9, { amount: '20' })).resolves.toBe(false)
    await state.handleDelete(9)
    expect(mocks.showComposableApiErrorToast.mock.calls).toEqual([
      [error, '交易更新失敗'],
      [error, '刪除失敗'],
    ])
    expect(mocks.confirm).not.toHaveBeenCalled()
    unmount()
  })
})
