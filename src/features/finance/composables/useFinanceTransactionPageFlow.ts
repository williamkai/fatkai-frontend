import type { ComputedRef, Ref } from 'vue'

import {
  useResponsiveDatePickerPlacement,
  type DatePickerPopperOptions,
} from '@/composables/useResponsiveDatePickerPlacement'
import { clampYmdRangeOnChange } from '@/core/utils/date'
import type {
  AccountItem,
  CategoryItem,
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  TransactionType,
  UpdateTransactionData,
} from '../types'
import { buildBookableAccountOptions, type AccountSelectOption } from '../utils/accountHierarchy'
import { useFinanceAccounts } from './useFinanceAccounts'
import { useFinanceCategories } from './useFinanceCategories'
import { useFinanceTransactions } from './useFinanceTransactions'

export interface TransactionTypeFilterOption {
  label: string
  value: TransactionType
}

export interface UseFinanceTransactionPageFlowReturn {
  list: Ref<TransactionItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  queryParams: TransactionQueryParams
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<void>
  accounts: Ref<AccountItem[]>
  accountFilterOptions: ComputedRef<AccountSelectOption[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  showDialog: Ref<boolean>
  editingItem: Ref<TransactionItem | null>
  isSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: TransactionItem) => void
  handleSubmit: (data: CreateTransactionData | UpdateTransactionData, id?: number) => Promise<void>
  transactionTypeFilterOptions: TransactionTypeFilterOption[]
  selectedStartDate: Ref<string>
  selectedEndDate: Ref<string>
  pickerPlacement: ComputedRef<'bottom' | 'bottom-start'>
  pickerPopperOptions: DatePickerPopperOptions
  handleDateChange: (type: 'start' | 'end', value: string) => void
  resetFilters: () => void
}

export function useFinanceTransactionPageFlow(): UseFinanceTransactionPageFlowReturn {
  const {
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
  } = useFinanceTransactions({ fetchListOnMount: true })

  const { list: accounts } = useFinanceAccounts({ fetchListOnMount: true })
  const accountFilterOptions = computed(() => buildBookableAccountOptions(accounts.value))
  const { incomeCategories, expenseCategories } = useFinanceCategories({ fetchListOnMount: true })

  const showDialog = ref(false)
  const editingItem = ref<TransactionItem | null>(null)
  const isSubmitting = ref(false)

  const openCreate = (): void => {
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: TransactionItem): void => {
    editingItem.value = item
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
        success = await createTransaction(data as CreateTransactionData)
      }
      if (success) {
        await fetchData()
        showDialog.value = false
        editingItem.value = null
      }
    } finally {
      isSubmitting.value = false
    }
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
  const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

  const applyDateFilter = (): void => {
    queryParams.start_date = selectedStartDate.value || undefined
    queryParams.end_date = selectedEndDate.value || undefined
    handleSearch()
  }

  const handleDateChange = (type: 'start' | 'end', value: string): void => {
    const next = clampYmdRangeOnChange(
      { start: selectedStartDate.value, end: selectedEndDate.value },
      type,
      value,
    )
    selectedStartDate.value = next.start
    selectedEndDate.value = next.end
    applyDateFilter()
  }

  const resetFilters = (): void => {
    queryParams.account_id = undefined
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
    queryParams,
    handleSearch,
    changePage,
    handleDelete,
    accounts,
    accountFilterOptions,
    incomeCategories,
    expenseCategories,
    showDialog,
    editingItem,
    isSubmitting,
    openCreate,
    openEdit,
    handleSubmit,
    transactionTypeFilterOptions,
    selectedStartDate,
    selectedEndDate,
    pickerPlacement,
    pickerPopperOptions,
    handleDateChange,
    resetFilters,
  }
}
