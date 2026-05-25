<script setup lang="ts">
import type { BudgetItem } from '../types'

const { list, summaries, isLoading, isSummaryLoading, fetchData, fetchSummaries, handleDelete } =
  useFinanceBudgets()

const showDialog = ref(false)
const editingItem = ref<BudgetItem | null>(null)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (budgetId: number) => {
  const found = list.value.find((b) => b.id === budgetId)
  if (found) {
    editingItem.value = found
    showDialog.value = true
  }
}

const handleSuccess = async () => {
  await fetchData()
  await fetchSummaries()
}

const activeSummaries = computed(() => summaries.value.filter((s) => s.budget.is_active))
const inactiveSummaries = computed(() => summaries.value.filter((s) => !s.budget.is_active))

const totalBudgetLoading = computed(() => isLoading.value || isSummaryLoading.value)
</script>

<template>
  <div class="space-y-6 pb-20">
    <BasePageHeader
      title="預算管理"
      subtitle="控制支出，掌握財務目標"
      icon="📊"
      theme="green"
      layout="center"
    />

    <div class="relative min-h-75">
      <BaseLoading :active="totalBudgetLoading" text="載入預算中..." theme="green" />

      <BaseEmptyState
        v-if="!totalBudgetLoading && summaries.length === 0"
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
        <div v-if="activeSummaries.length > 0">
          <h2 class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3">
            啟用中（{{ activeSummaries.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <BudgetCard
              v-for="summary in activeSummaries"
              :key="summary.budget.id"
              :summary="summary"
              @edit="openEdit"
              @delete="handleDelete"
            />
          </div>
        </div>

        <!-- 停用的預算 -->
        <div v-if="inactiveSummaries.length > 0">
          <h2 class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3">
            未啟用（{{ inactiveSummaries.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <BudgetCard
              v-for="summary in inactiveSummaries"
              :key="summary.budget.id"
              :summary="summary"
              @edit="openEdit"
              @delete="handleDelete"
            />
          </div>
        </div>
      </div>
    </div>

    <BudgetFormDialog
      v-model="showDialog"
      :edit-data="editingItem"
      @success="handleSuccess"
    />

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
