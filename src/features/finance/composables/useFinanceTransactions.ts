import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeAccountAPI, financeTransactionAPI } from '../api'
import {
  getByClientUuid as getLocalAccount,
  listAccounts as listLocalAccounts,
} from '../offline/accountRepository'
import {
  getByClientUuid as getLocalCategory,
  listCategories as listLocalCategories,
} from '../offline/categoryRepository'
import { localIdFromClientUuid } from '@/core/offline/localId'
import {
  createTransaction as createLocalTransaction,
  deleteTransaction as deleteLocalTransaction,
  listTransactions as listLocalTransactions,
  updateTransaction as updateLocalTransaction,
} from '../offline/transactionRepository'
import type { FinanceTransactionMirrorRecord } from '../offline/types'
import type {
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  UpdateTransactionData,
} from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

const ACCOUNT_ARCHIVED_ERROR_CODE = 'FINANCE_ACCOUNT_ARCHIVED'
const LOCAL_PER_PAGE = 20

/** 交易涉及的帳戶已封存（見 L-CS-04）：引導重新啟用相關帳戶，而非只顯示無法動作的錯誤。 */
async function promptReactivateArchivedAccounts(transaction: TransactionItem): Promise<void> {
  const candidates = [
    { id: transaction.account_id, name: transaction.account.name },
    ...(transaction.transfer_account_id != null && transaction.transfer_account
      ? [{ id: transaction.transfer_account_id, name: transaction.transfer_account.name }]
      : []),
  ]
  const names = candidates.map((c) => c.name).join('、')

  try {
    await ElMessageBox.confirm(
      `此操作涉及的帳戶（${names}）已封存或不存在。是否嘗試重新啟用相關帳戶後再重試？`,
      '帳戶已封存',
      { confirmButtonText: '重新啟用', cancelButtonText: '取消', type: 'warning' },
    )
  } catch (error: unknown) {
    if (error === 'cancel' || error === 'close') return
    showComposableApiErrorToast(error, '確認視窗發生非預期錯誤')
    return
  }

  const results = await Promise.allSettled(
    candidates.map((c) => financeAccountAPI.reactivate(c.id)),
  )
  const reactivatedCount = results.filter((r) => r.status === 'fulfilled' && r.value.result).length

  if (reactivatedCount > 0) {
    ElMessage.success(`已重新啟用 ${reactivatedCount} 個帳戶，請重新嘗試剛才的操作`)
  } else {
    ElMessage.error('找不到需要重新啟用的帳戶，請確認交易資訊')
  }
}

async function mirrorToItem(
  record: FinanceTransactionMirrorRecord,
): Promise<TransactionItem | null> {
  const account = await getLocalAccount(record.accountClientUuid)
  if (!account) return null
  const category = record.categoryClientUuid
    ? await getLocalCategory(record.categoryClientUuid)
    : undefined
  const transferAccount = record.transferAccountClientUuid
    ? await getLocalAccount(record.transferAccountClientUuid)
    : undefined

  return {
    id: localIdFromClientUuid(record.clientUuid),
    account_id: localIdFromClientUuid(account.clientUuid),
    account: {
      id: localIdFromClientUuid(account.clientUuid),
      name: account.name,
      account_type: account.accountType,
      currency: account.currency,
    },
    category_id: category ? localIdFromClientUuid(category.clientUuid) : null,
    category: category
      ? {
          id: localIdFromClientUuid(category.clientUuid),
          name: category.name,
          icon: category.icon,
          color: category.color,
        }
      : null,
    transaction_type: record.transactionType,
    amount: record.amount,
    transaction_at: record.transactionAt,
    merchant: record.merchant,
    description: record.description,
    note: record.note,
    transfer_account_id: transferAccount ? localIdFromClientUuid(transferAccount.clientUuid) : null,
    transfer_account: transferAccount
      ? {
          id: localIdFromClientUuid(transferAccount.clientUuid),
          name: transferAccount.name,
          account_type: transferAccount.accountType,
          currency: transferAccount.currency,
        }
      : null,
    created_at: '',
    updated_at: '',
  }
}

async function resolveAccountClientUuid(accountId: number): Promise<string | null> {
  const records = await listLocalAccounts()
  return records.find((r) => localIdFromClientUuid(r.clientUuid) === accountId)?.clientUuid ?? null
}

export interface UseFinanceTransactionsOptions {
  /** 為 true 時於 onMounted 自動拉列表；嵌入於 Dialog 時設 false */
  fetchListOnMount?: boolean
}

export interface UseFinanceTransactionsReturn {
  list: Ref<TransactionItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  queryParams: TransactionQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<void>
  createTransaction: (data: CreateTransactionData) => Promise<boolean>
  updateTransaction: (id: number, data: UpdateTransactionData) => Promise<boolean>
}

export function useFinanceTransactions(
  options?: UseFinanceTransactionsOptions,
): UseFinanceTransactionsReturn {
  const accessMode = useFinanceAccessMode()

  const localList = ref<TransactionItem[]>([])
  const localTotal = ref(0)
  const isLocalLoading = ref(false)
  const localQueryParams = reactive<TransactionQueryParams>({ page: 1, per_page: LOCAL_PER_PAGE })

  const refreshLocal = async (): Promise<void> => {
    isLocalLoading.value = true
    try {
      const records = await listLocalTransactions()
      const mapped = (await Promise.all(records.map((r) => mirrorToItem(r)))).filter(
        (item): item is TransactionItem => item !== null,
      )
      const filtered = mapped
        .filter(
          (item) =>
            localQueryParams.account_id == null || item.account_id === localQueryParams.account_id,
        )
        .filter(
          (item) =>
            localQueryParams.category_id == null ||
            item.category_id === localQueryParams.category_id,
        )
        .filter(
          (item) =>
            localQueryParams.transaction_type == null ||
            item.transaction_type === localQueryParams.transaction_type,
        )
        .filter(
          (item) =>
            !localQueryParams.start_date || item.transaction_at >= localQueryParams.start_date,
        )
        .filter(
          (item) => !localQueryParams.end_date || item.transaction_at <= localQueryParams.end_date,
        )
        .sort((a, b) => b.transaction_at.localeCompare(a.transaction_at))

      localTotal.value = filtered.length
      const page = localQueryParams.page ?? 1
      const perPage = localQueryParams.per_page ?? LOCAL_PER_PAGE
      localList.value = filtered.slice((page - 1) * perPage, page * perPage)
    } finally {
      isLocalLoading.value = false
    }
  }

  const {
    list: onlineList,
    total: onlineTotal,
    queryParams: onlineQueryParams,
    fetchData: onlineFetch,
    handleSearch: onlineHandleSearch,
    changePage: onlineChangePage,
    handleDelete: onlineHandleDelete,
    isLoading: onlineLoading,
  } = useBaseList<TransactionItem, TransactionQueryParams>(financeTransactionAPI, {
    page: 1,
    per_page: 20,
  })

  const list = computed(() => (accessMode.isLocalOnly.value ? localList.value : onlineList.value))
  const total = computed(() =>
    accessMode.isLocalOnly.value ? localTotal.value : onlineTotal.value,
  )
  const isLoading = computed(() =>
    accessMode.isLocalOnly.value ? isLocalLoading.value : onlineLoading.value,
  )
  const queryParams = accessMode.isLocalOnly.value ? localQueryParams : onlineQueryParams

  const fetchData = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocal()
      return
    }
    await onlineFetch()
  }

  const handleSearch = (): void => {
    if (accessMode.isLocalOnly.value) {
      localQueryParams.page = 1
      void refreshLocal()
      return
    }
    onlineHandleSearch()
  }

  const changePage = (page: number): void => {
    if (accessMode.isLocalOnly.value) {
      localQueryParams.page = page
      void refreshLocal()
      return
    }
    onlineChangePage(page)
  }

  const createTransaction = async (data: CreateTransactionData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const accountClientUuid = await resolveAccountClientUuid(data.account_id)
      if (!accountClientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      const categoryClientUuid =
        data.category_id != null ? await resolveCategoryClientUuid(data.category_id) : null
      const transferAccountClientUuid =
        data.transfer_account_id != null
          ? await resolveAccountClientUuid(data.transfer_account_id)
          : null
      try {
        await createLocalTransaction({
          accountClientUuid,
          categoryClientUuid,
          transactionType: data.transaction_type,
          amount: Number(data.amount),
          transactionAt: data.transaction_at,
          merchant: data.merchant ?? null,
          description: data.description ?? null,
          note: data.note ?? null,
          transferAccountClientUuid,
        })
        await refreshLocal()
        ElMessage.success('交易新增成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '交易新增失敗')
        return false
      }
    }

    try {
      const response = await financeTransactionAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '交易新增失敗')
        return false
      }
      ElMessage.success('交易新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '交易新增失敗')
      return false
    }
  }

  const updateTransaction = async (id: number, data: UpdateTransactionData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const records = await listLocalTransactions()
      const existing = records.find((r) => localIdFromClientUuid(r.clientUuid) === id)
      if (!existing) {
        ElMessage.error('找不到該交易記錄')
        return false
      }
      const categoryClientUuid =
        data.category_id !== undefined
          ? data.category_id != null
            ? await resolveCategoryClientUuid(data.category_id)
            : null
          : existing.categoryClientUuid
      try {
        await updateLocalTransaction(existing.clientUuid, {
          amount: data.amount !== undefined ? Number(data.amount) : existing.amount,
          transactionAt: data.transaction_at ?? existing.transactionAt,
          merchant: data.merchant !== undefined ? data.merchant : existing.merchant,
          description: data.description !== undefined ? data.description : existing.description,
          note: data.note !== undefined ? data.note : existing.note,
          categoryClientUuid,
        })
        await refreshLocal()
        ElMessage.success('交易更新成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '交易更新失敗')
        return false
      }
    }

    try {
      const response = await financeTransactionAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '交易更新失敗')
        return false
      }
      ElMessage.success('交易更新成功')
      return true
    } catch (error: unknown) {
      if (error instanceof AppError && error.code === ACCOUNT_ARCHIVED_ERROR_CODE) {
        const transaction = list.value.find((t) => t.id === id)
        if (transaction) {
          await promptReactivateArchivedAccounts(transaction)
          return false
        }
      }
      showComposableApiErrorToast(error, '交易更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      const records = await listLocalTransactions()
      const existing = records.find((r) => localIdFromClientUuid(r.clientUuid) === id)
      if (!existing) return
      await confirmAndDelete(
        async () => {
          await deleteLocalTransaction(existing.clientUuid)
        },
        {
          message: '確定要刪除此筆交易記錄嗎？（本機儲存，未同步）',
          successMessage: '刪除成功',
          afterSuccess: () => refreshLocal(),
        },
      )
      return
    }

    await onlineHandleDelete(id, '確定要刪除此筆交易記錄嗎？', (err) => {
      if (err instanceof AppError && err.code === ACCOUNT_ARCHIVED_ERROR_CODE) {
        const transaction = list.value.find((t) => t.id === id)
        if (transaction) {
          void promptReactivateArchivedAccounts(transaction)
          return
        }
      }
      showComposableApiErrorToast(err, '刪除失敗')
    })
  }

  if (options?.fetchListOnMount) {
    onMounted(() => fetchData())
  }

  return {
    list,
    total,
    isLoading,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
    createTransaction,
    updateTransaction,
  }
}

async function resolveCategoryClientUuid(categoryId: number): Promise<string | null> {
  const records = await listLocalCategories()
  return records.find((r) => localIdFromClientUuid(r.clientUuid) === categoryId)?.clientUuid ?? null
}
