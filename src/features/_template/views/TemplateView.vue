<!--
  _template — scaffold for a feature view.

  Rules:
    - Page assembly only. No business logic here.
    - All data + actions come from composables.
    - No api.* calls or ElMessage.
-->
<script setup lang="ts">
import type { CreateTemplateData, TemplateItem, UpdateTemplateData } from '../types'
import { useTemplateList } from '../composables/useTemplate'

const { isLoading, list, totalItems, queryParams, handleSearch, changePage, createItem, updateItem, handleDelete } =
  useTemplateList({ fetchListOnMount: true })

const isDialogVisible = ref(false)
const editingItem = ref<TemplateItem | null>(null)

const openDialog = (item?: TemplateItem) => {
  editingItem.value = item ?? null
  isDialogVisible.value = true
}

const handleSubmit = async (data: CreateTemplateData | UpdateTemplateData) => {
  const ok = editingItem.value
    ? await updateItem(editingItem.value.id, data as UpdateTemplateData)
    : await createItem(data as CreateTemplateData)
  if (ok) isDialogVisible.value = false
}
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader title="功能標題" subtitle="功能說明" />

    <BaseListToolbar
      v-model:keyword="queryParams.keyword"
      placeholder="搜尋..."
      @search="handleSearch"
    />

    <BaseLoading :active="isLoading.value" />

    <BaseEmptyState v-if="!isLoading.value && list.value.length === 0"
      title="目前沒有資料"
      description="點擊右下角新增第一筆資料。"
    />

    <!-- list -->
    <div v-else class="space-y-3">
      <FeatureTemplate
        v-for="item in list.value"
        :key="item.id"
        :item="item"
        @edit="openDialog(item)"
        @delete="handleDelete(item.id)"
      />
    </div>

    <BasePagination
      v-if="totalItems.value > (queryParams.per_page ?? 12)"
      :total="totalItems.value"
      :page-size="queryParams.per_page"
      :current-page="queryParams.page"
      @change="changePage"
    />

    <!-- FAB -->
    <button @click="openDialog()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>

