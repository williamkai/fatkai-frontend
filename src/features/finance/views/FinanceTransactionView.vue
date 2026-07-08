<script setup lang="ts">
import type { TransactionItem, TransactionType } from '../types'

const { list, total, isLoading, queryParams, fetchData, handleSearch, changePage, handleDelete } =
  useFinanceTransactions({ fetchListOnMount: true })

import { buildBookableAccountOptions } from '../utils/account-hierarchy'

const { list: accounts } = useFinanceAccounts({ fetchListOnMount: true })
const accountFilterOptions = computed(() => buildBookableAccountOptions(accounts.value))
const { incomeCategories, expenseCategories } = useFinanceCategories()

const showDialog = ref(false)
const editingItem = ref<TransactionItem | null>(null)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: TransactionItem) => {
  editingItem.value = item
  showDialog.value = true
}

const handleSuccess = () => fetchData()

const transactionTypeFilterOptions: { label: string; value: TransactionType }[] = [
  { label: '收入', value: 'income' },
  { label: '支出', value: 'expense' },
  { label: '轉帳', value: 'transfer' },
  { label: '調整增加', value: 'adjustment_add' },
  { label: '調整減少', value: 'adjustment_sub' },
]

const selectedStartDate = ref<string | null>(null)
const selectedEndDate = ref<string | null>(null)

const applyDateFilter = () => {
  queryParams.start_date = selectedStartDate.value ?? undefined
  queryParams.end_date = selectedEndDate.value ?? undefined
  handleSearch()
}

const resetFilters = () => {
  queryParams.account_id = undefined
  queryParams.transaction_type = undefined
  selectedStartDate.value = null
  selectedEndDate.value = null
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
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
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

        <!-- 開始日期 -->
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-gray-500 dark:text-zinc-400">開始日期</label>
          <el-date-picker
            v-model="selectedStartDate"
            type="date"
            placeholder="開始日期"
            value-format="YYYY-MM-DD"
            clearable
            class="w-full!"
            @change="applyDateFilter"
          />
        </div>

        <!-- 結束日期 -->
        <div class="flex flex-col gap-1">
          <label class="text-xs font-medium text-gray-500 dark:text-zinc-400">結束日期</label>
          <el-date-picker
            v-model="selectedEndDate"
            type="date"
            placeholder="結束日期"
            value-format="YYYY-MM-DD"
            :disabled-date="
              (d: Date) => (selectedStartDate ? d < new Date(selectedStartDate) : false)
            "
            clearable
            class="w-full!"
            @change="applyDateFilter"
          />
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
      @success="handleSuccess"
    />

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
