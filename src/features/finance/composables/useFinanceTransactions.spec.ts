import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { TransactionItem } from '../types'
import { createFinanceTransaction, createTransactionPayload } from '../test/fixtures'
import { useFinanceTransactions, type UseFinanceTransactionsReturn } from './useFinanceTransactions'

const mocks = vi.hoisted(() => ({
  baseDelete: vi.fn(),
  confirm: vi.fn(),
  create: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  reactivate: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  useBaseList: vi.fn(),
}))

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api', () => ({
  financeAccountAPI: {
    reactivate: mocks.reactivate,
  },
  financeTransactionAPI: {
    create: mocks.create,
    delete: vi.fn(),
    list: vi.fn(),
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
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
    handleDelete: mocks.baseDelete,
    handleSearch: vi.fn(),
    isLoading: ref(false),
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
    mocks.baseDelete.mockResolvedValue(undefined)
    mocks.create.mockResolvedValue({ result: true, data: createFinanceTransaction() })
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

  it('更新遇帳戶封存衝突時，確認後重新啟用涉及帳戶並提示重試（L-CS-04）', async () => {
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
    mocks.confirm.mockResolvedValueOnce(undefined)
    mocks.reactivate.mockResolvedValueOnce({ result: true, data: createFinanceTransaction() })
    const { state, unmount } = mountFinanceTransactions()

    await state.handleDelete(9)
    const onError = mocks.baseDelete.mock.calls[0]?.[2] as
      | ((caughtError: unknown) => void)
      | undefined
    onError?.(createArchivedAccountError())
    await flushPromises()

    expect(mocks.reactivate).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('已重新啟用 1 個帳戶，請重新嘗試剛才的操作')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('刪除委派 useBaseList，固定確認文案並保留單一 error owner', async () => {
    const error = new Error('Delete failed')
    const { state, unmount } = mountFinanceTransactions()

    await state.handleDelete(9)

    expect(mocks.baseDelete).toHaveBeenCalledWith(
      9,
      '確定要刪除此筆交易記錄嗎？',
      expect.any(Function),
    )
    const onError = mocks.baseDelete.mock.calls[0]?.[2] as
      | ((caughtError: unknown) => void)
      | undefined
    expect(onError).toBeTypeOf('function')
    onError?.(error)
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
