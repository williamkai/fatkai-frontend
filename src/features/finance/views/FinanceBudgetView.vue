<script setup lang="ts">
import type { BudgetItem, CreateBudgetData, UpdateBudgetData } from '../types'

const { list, summaries, isLoading, isSummaryLoading, createBudget, updateBudget, handleDelete } =
  useFinanceBudgets({ fetchListOnMount: true })
const { expenseCategories } = useFinanceCategories()

const showDialog = ref(false)
const editingItem = ref<BudgetItem | null>(null)
const isSubmitting = ref(false)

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

const handleSubmit = async (
  data: CreateBudgetData | UpdateBudgetData,
  id?: number,
): Promise<void> => {
  isSubmitting.value = true
  try {
    let success = false
    if (id !== undefined) {
      success = await updateBudget(id, data as UpdateBudgetData)
    } else {
      success = await createBudget(data as CreateBudgetData)
    }
    // create／update 已內建 fetchData，此處只關 dialog
    if (success) {
      showDialog.value = false
      editingItem.value = null
    }
  } finally {
    isSubmitting.value = false
  }
}

// summaries API 僅回 active；未啟用改由完整 list 渲染
const activeSummaries = computed(() => summaries.value)
const inactiveBudgets = computed(() => list.value.filter((b) => !b.is_active))

const totalBudgetLoading = computed(() => isLoading.value || isSummaryLoading.value)
</script>

<template>
  <div class="space-y-6">
    <div class="relative min-h-75">
      <BaseLoading :active="totalBudgetLoading" text="載入預算中..." theme="green" />

      <BaseEmptyState
        v-if="!totalBudgetLoading && list.length === 0"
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
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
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

        <!-- 停用的預算（來自完整 list，非 summaries） -->
        <div v-if="inactiveBudgets.length > 0">
          <h2
            class="text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
          >
            未啟用（{{ inactiveBudgets.length }}）
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <BudgetCard
              v-for="budget in inactiveBudgets"
              :key="budget.id"
              :budget="budget"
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
      :expense-categories="expenseCategories"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />

    <button @click="openCreate" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
