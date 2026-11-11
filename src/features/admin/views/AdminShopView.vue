<script setup lang="ts">
import { useAdminShopCategory } from '../composables/useAdminShopCategory'
import type { AdminProductCategory, ProductCategoryFormValue } from '../types'

const {
  isLoading,
  isSubmitting,
  categories,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = useAdminShopCategory()

const showCategoryDialog = ref(false)
const editingCategory = ref<AdminProductCategory | null>(null)

const categoryEditData = computed<ProductCategoryFormValue | null>(() => {
  if (!editingCategory.value) return null
  const { name, sort_order, is_active } = editingCategory.value
  return { name, sort_order, is_active }
})

const openCreateCategory = (): void => {
  editingCategory.value = null
  showCategoryDialog.value = true
}
const openEditCategory = (category: AdminProductCategory): void => {
  editingCategory.value = category
  showCategoryDialog.value = true
}

const handleCategorySubmit = async (data: ProductCategoryFormValue): Promise<void> => {
  const ok = editingCategory.value
    ? await updateCategory(editingCategory.value.id, data)
    : await createCategory(data)
  if (ok) showCategoryDialog.value = false
}

/** 直接在列表切換啟用狀態（停用是仍有商品使用時唯一的下架方式） */
const toggleCategoryActive = (category: AdminProductCategory, value: boolean): Promise<boolean> =>
  updateCategory(category.id, { is_active: value })

onMounted(() => {
  void fetchCategories()
})
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="商品管理"
      subtitle="維護 Shop 的商品分類"
      icon="🛍️"
      theme="indigo"
      layout="center"
    />

    <div class="flex items-center justify-end gap-3">
      <el-button type="primary" @click="openCreateCategory">新增分類</el-button>
    </div>

    <div
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading :active="isLoading || isSubmitting" text="處理中..." theme="indigo" />

      <el-table :data="categories" row-key="id" style="width: 100%">
        <el-table-column label="名稱" prop="name" min-width="160" />
        <el-table-column label="排序" prop="sort_order" width="80" />
        <el-table-column label="啟用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.is_active"
              :aria-label="`切換分類 ${row.name} 的啟用狀態`"
              @change="
                (value: string | number | boolean) => toggleCategoryActive(row, value === true)
              "
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEditCategory(row)">編輯</el-button>
            <el-button size="small" type="danger" plain @click="deleteCategory(row)">
              刪除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <BaseEmptyState
        v-if="!isLoading && categories.length === 0"
        title="還沒有商品分類"
        description="可以按右上角新增"
      />
    </div>

    <AdminShopCategoryFormDialog
      v-model="showCategoryDialog"
      :edit-data="categoryEditData"
      :loading="isSubmitting"
      @submit="handleCategorySubmit"
    />
  </div>
</template>
