<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { buildBookableAccountOptions } from '../utils/account-hierarchy'
import type {
  CreateTransactionData,
  TransactionItem,
  TransactionType,
  UpdateTransactionData,
} from '../types'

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
const { incomeCategories, expenseCategories } = useFinanceCategories()

const showDialog = ref(false)
const editingItem = ref<TransactionItem | null>(null)
const isSubmitting = ref(false)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: TransactionItem) => {
  editingItem.value = item
  showDialog.value = true
}

const handleSubmit = async (
  data: CreateTransactionData | UpdateTransactionData,
  id?: number,
): Promise<void> => {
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

const transactionTypeFilterOptions: { label: string; value: TransactionType }[] = [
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
  let start = selectedStartDate.value
  let end = selectedEndDate.value
  if (type === 'start') start = value
  if (type === 'end') end = value

  if (start && end && start > end) {
    if (type === 'start') end = start
    else start = end
  }

  selectedStartDate.value = start
  selectedEndDate.value = end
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
</script>

<template>
  <div class="space-y-6">
    <!-- 篩選工具列 -->
    <div
      class="bg-white dark:bg-zinc-800 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 p-4"
    >
      <div class="grid grid-cols-2 gap-3">
        <!-- 帳戶篩選 -->
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-gray-500 dark:text-zinc-400">帳戶</label>
          <el-select
            v-model="queryParams.account_id"
            placeholder="全部帳戶"
            clearable
            class="w-full!"
            @change="handleSearch"
          >
            <el-option
              v-for="opt in accountFilterOptions"
              :key="opt.id"
              :label="opt.label"
              :value="opt.id"
            />
          </el-select>
        </div>

        <!-- 類型篩選 -->
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-gray-500 dark:text-zinc-400">類型</label>
          <el-select
            v-model="queryParams.transaction_type"
            placeholder="全部類型"
            clearable
            class="w-full!"
            @change="handleSearch"
          >
            <el-option
              v-for="opt in transactionTypeFilterOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </div>
      </div>

      <!-- 日期區間：對齊身體數據自訂區間 -->
      <div
        class="mt-3 mx-auto max-w-md bg-gray-50/50 dark:bg-zinc-900/30 rounded-[20px] p-1.5 border border-dashed border-gray-200 dark:border-zinc-700/50"
      >
        <div class="flex items-center gap-2 p-1">
          <div class="relative flex-1 group h-10">
            <div
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
            >
              <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
              <span
                class="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                >{{ selectedStartDate || '開始日期' }}</span
              >
            </div>
            <el-date-picker
              :model-value="selectedStartDate || undefined"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleDateChange('start', String($event ?? ''))"
            />
          </div>

          <div class="text-gray-300 font-bold">~</div>

          <div class="relative flex-1 group h-10">
            <div
              class="absolute inset-0 bg-white dark:bg-zinc-800 rounded-xl ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
            >
              <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
              <span
                class="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                >{{ selectedEndDate || '結束日期' }}</span
              >
            </div>
            <el-date-picker
              :model-value="selectedEndDate || undefined"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="handleDateChange('end', String($event ?? ''))"
            />
          </div>
        </div>
      </div>

      <!-- 重設按鈕：手機置中，桌機靠右 -->
      <div class="mt-3 flex justify-center sm:justify-end">
        <el-button @click="resetFilters">重設篩選</el-button>
      </div>
    </div>

    <!-- 列表主體 -->
    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入交易中..." theme="green" />

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
        icon="📋"
        title="沒有符合條件的交易記錄"
        description="試著新增第一筆交易，或調整篩選條件"
        action-label="新增交易"
        @action="openCreate"
      />

      <div
        v-else
        :class="{ 'opacity-40 pointer-events-none': isLoading }"
        class="transition-opacity duration-200"
      >
        <div
          class="bg-white dark:bg-zinc-800 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden"
        >
          <div
            class="px-4 py-3 border-b border-gray-100 dark:border-zinc-700 flex items-center justify-between"
          >
            <span class="text-sm font-semibold text-gray-700 dark:text-zinc-200">
              共 {{ total }} 筆
            </span>
            <el-select
              v-model="queryParams.per_page"
              class="w-24!"
              size="small"
              @change="handleSearch"
            >
              <el-option :value="20" label="20 筆" />
              <el-option :value="50" label="50 筆" />
              <el-option :value="100" label="100 筆" />
            </el-select>
          </div>

          <TransactionListItem
            v-for="tx in list"
            :key="tx.id"
            :transaction="tx"
            @edit="openEdit"
            @delete="handleDelete"
          />
        </div>
      </div>
    </div>

    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page ?? 20"
      v-model:current-page="queryParams.page!"
      theme="green"
      @change="changePage"
    />

    <TransactionFormDialog
      v-model="showDialog"
      :edit-data="editingItem"
      :accounts="accounts"
      :income-categories="incomeCategories"
      :expense-categories="expenseCategories"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
