<script setup lang="ts">
const {
  isLoading,
  foodList,
  totalItems,
  queryParams,
  fetchFoods,
  handleSearch,
  dietSearchKeywords,
  handleDelete,
  showFormDialog,
  editingFood,
  isFormSubmitting,
  openCreate,
  openEdit,
  submitForm,
  isLocallyDeletable,
  isOnline,
  isPwaStandalone,
  isSyncing,
  shouldReadLocalMirror,
  syncNow,
} = useFoodLibraryPage()

const viewMode = ref<'grid' | 'list'>('grid')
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

    <div class="flex items-center justify-between gap-2">
      <p
        v-if="shouldReadLocalMirror"
        class="text-xs text-amber-600 dark:text-amber-400 font-medium"
      >
        離線瀏覽中：僅能查看與新增，編輯請連線後再試；未同步的自訂食物若未被使用可直接刪除
      </p>
      <div v-else class="flex-1"></div>

      <button
        v-if="isPwaStandalone"
        type="button"
        aria-label="同步食物庫資料"
        :disabled="!isOnline || isSyncing"
        class="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
        @click="syncNow"
      >
        <el-icon :class="{ 'animate-spin': isSyncing }"><i-ep-refresh /></el-icon>
        {{ isSyncing ? '同步中...' : '同步伺服器資料' }}
      </button>
    </div>

    <FoodListToolbar
      v-model:keyword="queryParams.keyword"
      v-model:scope="queryParams.scope"
      v-model:sort-by="queryParams.sort_by"
      v-model:order="queryParams.order"
      v-model:view-mode="viewMode"
      :diet-search-keywords="dietSearchKeywords"
      @search="handleSearch"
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
            :local-deletable="
              shouldReadLocalMirror ? isLocallyDeletable(food.client_uuid) : undefined
            "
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
            :local-deletable="
              shouldReadLocalMirror ? isLocallyDeletable(food.client_uuid) : undefined
            "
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

    <FoodFormDialog
      v-model="showFormDialog"
      :edit-data="editingFood"
      :loading="isFormSubmitting"
      @submit="submitForm"
    />

    <button @click="openCreate()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
