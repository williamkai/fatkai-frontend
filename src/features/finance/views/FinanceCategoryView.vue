<script setup lang="ts">
const {
  incomeCategories,
  expenseCategories,
  isLoading,
  loadError,
  fetchCategories,
  showDialog,
  editingItem,
  activeTab,
  isSubmitting,
  openCreate,
  openEdit,
  handleSubmit,
  handleDelete,
  topLevelExpense,
  topLevelIncome,
  totalCount,
} = useFinanceCategoryPageFlow()
</script>

<template>
  <div class="space-y-6">
    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入分類中..." theme="green" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchCategories" />
      <BaseEmptyState
        v-else-if="!isLoading && totalCount === 0"
        icon="🗂️"
        title="尚無任何分類"
        description="新增自訂分類以便記帳時快速選擇"
        action-label="新增第一個分類"
        @action="openCreate"
      />

      <div
        v-else
        :class="{ 'opacity-40 pointer-events-none': isLoading }"
        class="transition-opacity duration-200"
      >
        <el-tabs stretch v-model="activeTab" class="custom-tabs">
          <!-- 支出分類 -->
          <el-tab-pane label="支出分類" name="expense">
            <ul v-if="topLevelExpense.length > 0" class="space-y-3 pt-2">
              <li v-for="cat in topLevelExpense" :key="cat.id">
                <CategoryRow
                  :category="cat"
                  :all-categories="expenseCategories"
                  :disabled="isLoading"
                  @edit="openEdit"
                  @delete="handleDelete"
                />
              </li>
            </ul>
            <div v-else class="py-10 text-center text-gray-400 dark:text-zinc-500 text-sm">
              尚無支出分類
            </div>
          </el-tab-pane>

          <!-- 收入分類 -->
          <el-tab-pane label="收入分類" name="income">
            <ul v-if="topLevelIncome.length > 0" class="space-y-3 pt-2">
              <li v-for="cat in topLevelIncome" :key="cat.id">
                <CategoryRow
                  :category="cat"
                  :all-categories="incomeCategories"
                  :disabled="isLoading"
                  @edit="openEdit"
                  @delete="handleDelete"
                />
              </li>
            </ul>
            <div v-else class="py-10 text-center text-gray-400 dark:text-zinc-500 text-sm">
              尚無收入分類
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>

    <CategoryFormDialog
      v-model="showDialog"
      :edit-item="editingItem"
      :income-categories="incomeCategories"
      :expense-categories="expenseCategories"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />

    <button type="button" aria-label="新增分類" class="app-fab-glass" @click="openCreate">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
