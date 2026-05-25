<script setup lang="ts">
import type { CategoryItem, CreateCategoryData, UpdateCategoryData } from '../types'

const {
  allCategories,
  incomeCategories,
  expenseCategories,
  isLoading,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = useFinanceCategories()

const showDialog = ref(false)
const editingItem = ref<CategoryItem | null>(null)
const activeTab = ref<'expense' | 'income'>('expense')

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: CategoryItem) => {
  editingItem.value = item
  showDialog.value = true
}

const handleSubmit = async (data: CreateCategoryData | UpdateCategoryData, id?: number) => {
  let success = false
  if (id !== undefined) {
    success = await updateCategory(id, data as UpdateCategoryData)
  } else {
    success = await createCategory(data as CreateCategoryData)
  }
  if (success) await fetchCategories()
}

const handleDelete = async (item: CategoryItem) => {
  try {
    await ElMessageBox.confirm(
      `確定要刪除分類「${item.name}」嗎？${item.children.length > 0 ? '（此分類含子分類，子分類也將一併刪除）' : ''}`,
      '刪除確認',
      {
        confirmButtonText: '確定刪除',
        cancelButtonText: '取消',
        type: 'warning',
        confirmButtonClass: 'el-button--danger',
      },
    )
    await deleteCategory(item.id)
  } catch {
    // 使用者取消，不做任何事
  }
}

/** 頂層分類（parent_id === null）含子分類列表 */
const topLevelExpense = computed(() => expenseCategories.value.filter((c) => c.parent_id === null))
const topLevelIncome = computed(() => incomeCategories.value.filter((c) => c.parent_id === null))

const totalCount = computed(() => allCategories.value.length)
</script>

<template>
  <div class="space-y-6 pb-20">
    <BasePageHeader
      title="分類管理"
      subtitle="管理您的收支分類，自訂分類可新增、編輯與刪除"
      icon="🗂️"
      theme="green"
      layout="center"
    />

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入分類中..." theme="green" />

      <BaseEmptyState
        v-if="!isLoading && totalCount === 0"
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
        <el-tabs stretch v-model="activeTab" class="finance-category-tabs">
          <!-- 支出分類 -->
          <el-tab-pane label="支出分類" name="expense">
            <div v-if="topLevelExpense.length > 0" class="space-y-3 pt-2">
              <CategoryRow
                v-for="cat in topLevelExpense"
                :key="cat.id"
                :category="cat"
                :all-categories="expenseCategories"
                @edit="openEdit"
                @delete="handleDelete"
              />
            </div>
            <div v-else class="py-10 text-center text-gray-400 dark:text-zinc-500 text-sm">
              尚無支出分類
            </div>
          </el-tab-pane>

          <!-- 收入分類 -->
          <el-tab-pane label="收入分類" name="income">
            <div v-if="topLevelIncome.length > 0" class="space-y-3 pt-2">
              <CategoryRow
                v-for="cat in topLevelIncome"
                :key="cat.id"
                :category="cat"
                :all-categories="incomeCategories"
                @edit="openEdit"
                @delete="handleDelete"
              />
            </div>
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
      @submit="handleSubmit"
    />

    <button class="app-fab-glass" @click="openCreate">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
