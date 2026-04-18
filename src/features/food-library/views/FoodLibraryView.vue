<script setup lang="ts">
import type { FoodItem } from '../types'

const {
  isLoading,
  foodList,
  totalItems,
  queryParams,
  fetchFoods,
  handleSearch,
  handleSortChange,
  handleDelete,
} = useFoodList({ fetchListOnMount: true })

const viewMode = ref<'grid' | 'list'>('grid')
const showDialog = ref(false)
const editingFood = ref<FoodItem | null>(null)

const openCreate = () => {
  editingFood.value = null
  showDialog.value = true
}
const openEdit = (food: FoodItem) => {
  editingFood.value = food
  showDialog.value = true
}
const handleSuccess = () => fetchFoods()
</script>

<template>
  <div class="space-y-6 pb-20">
    <BasePageHeader
      title="食物資料庫"
      subtitle="管理與查詢您的營養攝取來源"
      icon="/images/library/FoodLib.png"
      theme="indigo"
      layout="center"
    />

    <FoodListToolbar
      v-model:keyword="queryParams.keyword"
      v-model:scope="queryParams.scope"
      v-model:sort-by="queryParams.sort_by"
      v-model:order="queryParams.order"
      v-model:view-mode="viewMode"
      @search="handleSearch"
      @sort-change="handleSortChange"
    />

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入美味中..." theme="indigo" />

      <BaseEmptyState
        v-if="!isLoading && foodList.length === 0"
        icon="/images/library/healthy-food.png"
        title="找不到相關食物"
        description="您可以調整搜尋條件，或是建立新的食物資料"
        action-label="試著新增一個？"
        @action="openCreate"
      />

      <div
        v-else
        :class="{ 'opacity-40 pointer-events-none': isLoading }"
        class="transition-opacity duration-200"
      >
        <div
          v-if="viewMode === 'grid'"
          class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          <FoodCard
            v-for="food in foodList"
            :key="food.id"
            :food="food"
            @edit="openEdit"
            @delete="handleDelete"
          />
        </div>

        <div
          v-else
          class="bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden"
        >
          <FoodListItem
            v-for="food in foodList"
            :key="food.id"
            :food="food"
            @edit="openEdit"
            @delete="handleDelete"
          />
        </div>
      </div>
    </div>

    <BasePagination
      :total="totalItems"
      :page-size="queryParams.per_page || 12"
      v-model:current-page="queryParams.page!"
      theme="indigo"
      @change="fetchFoods"
    />

    <FoodFormDialog v-model="showDialog" :edit-data="editingFood" @success="handleSuccess" />
  </div>
  <button @click="openCreate()" class="app-fab-glass">
    <el-icon><i-ep-plus /></el-icon>
  </button>
</template>
