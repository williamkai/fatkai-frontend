import type { ComputedRef, Ref } from 'vue'

import type { YmdDateRange } from '@/core/utils/date'
import type {
  AccountItem,
  CategoryItem,
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  TransactionType,
  UpdateTransactionData,
} from '../types'
import { showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { buildBookableAccountOptions, type AccountSelectOption } from '../utils/accountHierarchy'
import { buildCategoryFilterGroups, type CategoryFilterGroup } from '../utils/categoryFilterOptions'
import { useFinanceAccounts } from './useFinanceAccounts'
import { useFinanceCategories } from './useFinanceCategories'
import { useFinanceTransactions } from './useFinanceTransactions'
import { useFinanceTransactionSync } from './useFinanceTransactionSync'

export interface TransactionTypeFilterOption {
  label: string
  value: TransactionType
}

export interface UseFinanceTransactionPageFlowReturn {
  list: Ref<TransactionItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  queryParams: TransactionQueryParams
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<void>
  /** 對 blocked 的本機草稿重新排入同步（沿用 retryBlocked，刪除意圖不受影響） */
  retrySync: (clientUuid: string) => Promise<void>
  accounts: Ref<AccountItem[]>
  accountFilterOptions: ComputedRef<AccountSelectOption[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  /** 篩選用分類選項（依目前選的交易類型過濾；父分類包含其子分類的交易） */
  categoryFilterGroups: ComputedRef<CategoryFilterGroup[]>
  showDialog: Ref<boolean>
  editingItem: Ref<TransactionItem | null>
  isSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: TransactionItem) => void
  handleSubmit: (data: CreateTransactionData | UpdateTransactionData, id?: number) => Promise<void>
  transactionTypeFilterOptions: TransactionTypeFilterOption[]
  selectedStartDate: Ref<string>
  selectedEndDate: Ref<string>
  /** 收 BaseDateRangePicker 夾齊後的完整區間，立即套用查詢 */
  handleDateChange: (range: YmdDateRange) => void
  resetFilters: () => void
  /** 類型篩選變更：已選分類與新類型不符時一併清除，再重新查詢 */
  handleTypeChange: () => void
}

export function useFinanceTransactionPageFlow(): UseFinanceTransactionPageFlowReturn {
  const {
    list,
    total,
    isLoading,
    loadError,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete: deleteTransaction,
    createTransaction,
    updateTransaction,
  } = useFinanceTransactions({ fetchListOnMount: true })

  const { list: accounts, fetchData: refetchAccounts } = useFinanceAccounts({
    fetchListOnMount: true,
  })
  const accountFilterOptions = computed(() => buildBookableAccountOptions(accounts.value))
  const { incomeCategories, expenseCategories } = useFinanceCategories({ fetchListOnMount: true })
  const categoryFilterGroups = computed(() =>
    buildCategoryFilterGroups(
      [...expenseCategories.value, ...incomeCategories.value],
      queryParams.transaction_type,
    ),
  )

  const transactionSync = useFinanceTransactionSync()
  const retrySync = async (clientUuid: string): Promise<void> => {
    // drafts 只在掛載與同步後更新；草稿可能是之後才變成 blocked，重試前先刷新才找得到
    await transactionSync.refreshDrafts()
    await transactionSync.retryBlocked(clientUuid)
  }

  const showDialog = ref(false)
  const editingItem = ref<TransactionItem | null>(null)
  const isSubmitting = ref(false)
  // 「新增」表單每次開啟對應一個穩定的 client_uuid：送出失敗或回應遺失後按重試仍是同一筆，
  // 後端以它冪等去重；成功或重新開啟才換新
  let pendingCreateClientUuid: string | null = null
  // 內容改變後必須換新 uuid，否則後端按舊 uuid 去重會吃掉修改
  let pendingCreatePayloadKey: string | null = null

  const openCreate = (): void => {
    editingItem.value = null
    pendingCreateClientUuid = crypto.randomUUID()
    pendingCreatePayloadKey = null
    showDialog.value = true
  }

  const openEdit = (item: TransactionItem): void => {
    editingItem.value = item
    pendingCreateClientUuid = null
    showDialog.value = true
  }

  const handleSubmit = async (
    data: CreateTransactionData | UpdateTransactionData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    try {
      let success = false
      if (id !== undefined) {
        success = await updateTransaction(id, data as UpdateTransactionData)
      } else {
        const payloadKey = JSON.stringify({ ...data, client_uuid: undefined })
        if (
          !pendingCreateClientUuid ||
          (pendingCreatePayloadKey !== null && payloadKey !== pendingCreatePayloadKey)
        ) {
          pendingCreateClientUuid = crypto.randomUUID()
        }
        pendingCreatePayloadKey = payloadKey
        success = await createTransaction({
          ...(data as CreateTransactionData),
          client_uuid: pendingCreateClientUuid,
        })
        if (success) {
          pendingCreateClientUuid = null
          pendingCreatePayloadKey = null
        }
      }
      if (success) {
        // 交易會改變帳戶餘額：線上模式一併重抓帳戶，避免表單與篩選器顯示過期的 current_balance
        await Promise.all([fetchData(), refetchAccounts()])
        showDialog.value = false
        editingItem.value = null
      }
    } catch (error) {
      // 本機查詢／寫入（IndexedDB）reject 等非預期錯誤：顯示失敗並保留 Dialog 供重試
      showUnexpectedErrorToast(error, '交易儲存失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    await deleteTransaction(id)
    await refetchAccounts()
  }

  const transactionTypeFilterOptions: TransactionTypeFilterOption[] = [
    { label: '收入', value: 'income' },
    { label: '支出', value: 'expense' },
    { label: '轉帳', value: 'transfer' },
    { label: '調整增加', value: 'adjustment_add' },
    { label: '調整減少', value: 'adjustment_sub' },
  ]

  const selectedStartDate = ref('')
  const selectedEndDate = ref('')

  const applyDateFilter = (): void => {
    queryParams.start_date = selectedStartDate.value || undefined
    queryParams.end_date = selectedEndDate.value || undefined
    handleSearch()
  }

  const handleDateChange = (range: YmdDateRange): void => {
    selectedStartDate.value = range.start
    selectedEndDate.value = range.end
    applyDateFilter()
  }

  const handleTypeChange = (): void => {
    if (
      queryParams.category_id != null &&
      !categoryFilterGroups.value.some((group) =>
        group.options.some((option) => option.value === queryParams.category_id),
      )
    ) {
      queryParams.category_id = undefined
    }
    handleSearch()
  }

  const resetFilters = (): void => {
    queryParams.account_id = undefined
    queryParams.category_id = undefined
    queryParams.transaction_type = undefined
    selectedStartDate.value = ''
    selectedEndDate.value = ''
    queryParams.start_date = undefined
    queryParams.end_date = undefined
    handleSearch()
  }

  return {
    list,
    total,
    isLoading,
    loadError,
    fetchData,
    queryParams,
    handleSearch,
    changePage,
    handleDelete,
    retrySync,
    accounts,
    accountFilterOptions,
    incomeCategories,
    expenseCategories,
    categoryFilterGroups,
    showDialog,
    editingItem,
    isSubmitting,
    openCreate,
    openEdit,
    handleSubmit,
    transactionTypeFilterOptions,
    selectedStartDate,
    selectedEndDate,
    handleDateChange,
    resetFilters,
    handleTypeChange,
  }
}
