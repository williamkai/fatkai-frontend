<script setup lang="ts">
const {
  list,
  expenseCategories,
  showDialog,
  editingItem,
  isSubmitting,
  openCreate,
  openEdit,
  handleSubmit,
  handleValidationError,
  handleDelete,
  activeSummaries,
  inactiveBudgets,
  totalBudgetLoading,
  loadError,
  fetchData,
} = useFinanceBudgetPageFlow()
</script>

<template>
  <div class="space-y-6">
    <div class="relative min-h-75">
      <BaseLoading :active="totalBudgetLoading" text="載入預算中..." theme="green" />

      <BaseLoadError v-if="!totalBudgetLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!totalBudgetLoading && list.length === 0"
        icon="📊"
        title="尚未建立任何預算"
        description="設定預算可以幫助您控管每月支出"
        action-label="建立第一個預算"
        @action="openCreate"
      />

      <div
        v-else
        :class="{ 'opacity-40 pointer-events-none': totalBudgetLoading }"
        class="transition-opacity duration-200 space-y-6"
      >
        <!-- 啟用中的預算 -->
        <section v-if="activeSummaries.length > 0">
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
            啟用中（{{ activeSummaries.length }}）
          </h2>
          <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <li v-for="summary in activeSummaries" :key="summary.budget.id">
              <BudgetCard :summary="summary" @edit="openEdit" @delete="handleDelete" />
            </li>
          </ul>
        </section>

        <!-- 停用的預算（來自完整 list，非 summaries） -->
        <section v-if="inactiveBudgets.length > 0">
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
            未啟用（{{ inactiveBudgets.length }}）
          </h2>
          <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <li v-for="budget in inactiveBudgets" :key="budget.id">
              <BudgetCard :budget="budget" @edit="openEdit" @delete="handleDelete" />
            </li>
          </ul>
        </section>
      </div>
    </div>

    <BudgetFormDialog
      v-model="showDialog"
      :edit-data="editingItem"
      :expense-categories="expenseCategories"
      :loading="isSubmitting"
      @submit="handleSubmit"
      @validation-error="handleValidationError"
    />

    <button type="button" aria-label="新增預算" @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
