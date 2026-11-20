<script setup lang="ts">
const {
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
} = useFinanceTransactionPageFlow()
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
            aria-label="篩選帳戶"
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
            aria-label="篩選交易類型"
            placeholder="全部類型"
            clearable
            class="w-full!"
            @change="handleTypeChange"
          >
            <el-option
              v-for="opt in transactionTypeFilterOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </div>

        <!-- 收支分類篩選：選父分類會包含其子分類的交易 -->
        <div class="col-span-2 flex flex-col gap-1">
          <label class="text-xs font-medium text-gray-500 dark:text-zinc-400">收支分類</label>
          <el-select
            v-model="queryParams.category_id"
            aria-label="篩選收支分類"
            placeholder="全部分類"
            clearable
            filterable
            class="w-full!"
            @change="handleSearch"
          >
            <el-option-group
              v-for="group in categoryFilterGroups"
              :key="group.categoryType"
              :label="group.label"
            >
              <el-option
                v-for="opt in group.options"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-option-group>
          </el-select>
          <p class="text-xs text-gray-400 dark:text-zinc-500">
            選擇父分類時，也會顯示其子分類的交易
          </p>
        </div>
      </div>

      <!-- 日期區間 -->
      <BaseDateRangePicker
        class="mt-3"
        :start-date="selectedStartDate"
        :end-date="selectedEndDate"
        start-aria-label="篩選開始日期"
        end-aria-label="篩選結束日期"
        @change="handleDateChange"
      />

      <!-- 重設按鈕：手機置中，桌機靠右 -->
      <div class="mt-3 flex justify-center sm:justify-end">
        <el-button @click="resetFilters">重設篩選</el-button>
      </div>
    </div>

    <!-- 列表主體 -->
    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入交易中..." theme="green" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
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
              aria-label="每頁筆數"
              class="w-24!"
              size="small"
              @change="handleSearch"
            >
              <el-option :value="20" label="20 筆" />
              <el-option :value="50" label="50 筆" />
              <el-option :value="100" label="100 筆" />
            </el-select>
          </div>

          <ul class="divide-y divide-gray-100 dark:divide-zinc-700">
            <li v-for="tx in list" :key="tx.id">
              <TransactionListItem
                :transaction="tx"
                @edit="openEdit"
                @delete="handleDelete"
                @retry-sync="retrySync"
              />
            </li>
          </ul>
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

    <button type="button" aria-label="新增交易" @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
