<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'

import { useAdminMenuItems } from '../composables/useAdminMenuItems'
import { MENU_ITEM_PAGE_SIZE } from '../constants/menuItemInput'
import type { MenuItem, MenuItemFormValue } from '../types'
import { menuItemToForm, toMenuItemCreate, toMenuItemUpdate } from '../utils/menuItemForm'

const {
  isLoading,
  loadError,
  isSubmitting,
  menuItems,
  total,
  queryParams,
  fetchData,
  handleSearch,
  changePage,
  createItem,
  updateItem,
  toggleActive,
  deleteItem,
} = useAdminMenuItems()

const showDialog = ref(false)
const editingItem = ref<MenuItem | null>(null)
const editData = computed<MenuItemFormValue | null>(() =>
  editingItem.value ? menuItemToForm(editingItem.value) : null,
)

const openCreate = (): void => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: MenuItem): void => {
  editingItem.value = item
  showDialog.value = true
}

const handleSubmit = async (form: MenuItemFormValue): Promise<void> => {
  const original = editingItem.value
  if (original) {
    const patch = toMenuItemUpdate(original, form)
    if (Object.keys(patch).length === 0) {
      showDialog.value = false
      return
    }
    // not_found：菜色已在別處刪除（已提示並重讀），編輯畫面已無意義，一併關閉
    if ((await updateItem(original.id, patch)) !== 'failed') showDialog.value = false
    return
  }
  if (await createItem(toMenuItemCreate(form))) showDialog.value = false
}

const formatNumber = (value: number, digits: number): string => value.toFixed(digits)
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="餐廳菜單"
      subtitle="維護菜色的價格與每份營養素；顧客的飲食紀錄以這份營養素為準"
      icon="🍱"
      theme="orange"
      layout="center"
    />

    <div class="flex flex-wrap items-center justify-between gap-3">
      <AdminMenuItemToolbar
        :keyword="queryParams.keyword ?? ''"
        :is-active="queryParams.is_active ?? null"
        :sort-by="queryParams.sort_by ?? 'updated_at'"
        :order="queryParams.order ?? 'desc'"
        @update:keyword="queryParams.keyword = $event"
        @update:is-active="queryParams.is_active = $event"
        @update:sort-by="queryParams.sort_by = $event"
        @update:order="queryParams.order = $event"
        @search="handleSearch"
      />
      <el-button type="primary" @click="openCreate">新增菜色</el-button>
    </div>

    <div
      class="relative min-h-60 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading :active="isLoading || isSubmitting" text="處理中..." theme="orange" />

      <el-table v-if="menuItems.length > 0" :data="menuItems" row-key="id" style="width: 100%">
        <el-table-column label="名稱" min-width="160">
          <template #default="{ row }">
            <div class="font-medium">{{ row.name }}</div>
            <div v-if="row.description" class="truncate text-xs text-gray-400">
              {{ row.description }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="價格" width="90" align="right">
          <template #default="{ row }">{{ row.price }} 元</template>
        </el-table-column>
        <el-table-column label="熱量" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(row.calories, 1) }} kcal</template>
        </el-table-column>
        <el-table-column label="蛋白質／脂肪／碳水（g）" min-width="190" align="right">
          <template #default="{ row }">
            {{ formatNumber(row.protein, 2) }}／{{ formatNumber(row.fat, 2) }}／{{
              formatNumber(row.carbohydrates, 2)
            }}
          </template>
        </el-table-column>
        <el-table-column label="鈉" width="100" align="right">
          <template #default="{ row }">{{ formatNumber(row.sodium, 0) }} mg</template>
        </el-table-column>
        <el-table-column label="啟用" width="110" align="center">
          <template #default="{ row }">
            <div class="flex flex-col items-center gap-1">
              <el-switch
                :model-value="row.is_active"
                :aria-label="`切換菜色 ${row.name} 的啟用狀態`"
                @change="(value: string | number | boolean) => toggleActive(row, value === true)"
              />
              <el-tag v-if="!row.is_active" size="small" type="info">停用</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="更新時間" width="150">
          <template #default="{ row }">{{ formatUtcIsoToTpeDateTime(row.updated_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEdit(row)">編輯</el-button>
            <el-button size="small" type="danger" plain @click="deleteItem(row)">刪除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && menuItems.length === 0"
        title="沒有符合條件的菜色"
        description="可以調整篩選，或按右上角新增菜色"
      />
    </div>

    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page ?? MENU_ITEM_PAGE_SIZE"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />

    <AdminMenuItemFormDialog
      v-model="showDialog"
      :edit-data="editData"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />
  </div>
</template>
