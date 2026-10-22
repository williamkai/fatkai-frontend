<script setup lang="ts">
const {
  isLoading,
  loadError,
  fetchFoods,
  foodList,
  totalItems,
  queryParams,
  handleSearch,
  changePage,
  dietSearchKeywords,
  handleDelete,
  showFormDialog,
  editingFood,
  isFormSubmitting,
  openCreate,
  openEdit,
  submitForm,
  canAttachImageOnCreate,
  localDeleteVisibility,
  isOnline,
  isPwaStandalone,
  isSyncing,
  shouldReadLocalMirror,
  syncNow,
  canUploadImage,
  isUploadingImage,
  uploadingFoodId,
  handleUploadImage,
  vendors,
  categories,
  channelOptions,
  allergenOptions,
  allergenLabels,
  syncProgress,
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
        本機優先瀏覽中：新增食物與未同步的本機草稿可直接編輯/刪除；已同步項目的編輯/刪除需要連線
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

    <!-- 首次全量同步約 2,400 筆、分多頁下載，顯示進度避免使用者以為卡住 -->
    <p
      v-if="syncProgress"
      role="status"
      class="text-xs text-indigo-600 dark:text-indigo-300 font-medium"
    >
      正在下載食物資料：{{ syncProgress.loaded }} / {{ syncProgress.total }}
    </p>

    <FoodListToolbar
      v-model:keyword="queryParams.keyword"
      v-model:scope="queryParams.scope"
      v-model:sort-by="queryParams.sort_by"
      v-model:order="queryParams.order"
      v-model:vendor-id="queryParams.vendor_id"
      v-model:channel="queryParams.channel"
      v-model:category-id="queryParams.category_id"
      v-model:view-mode="viewMode"
      :diet-search-keywords="dietSearchKeywords"
      :vendors="vendors"
      :categories="categories"
      :channel-options="channelOptions"
      @search="handleSearch"
    />

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入美味中..." theme="indigo" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchFoods" />
      <BaseEmptyState
        v-else-if="!isLoading && foodList.length === 0"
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
        <ul
          v-if="viewMode === 'grid'"
          class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          <li v-for="food in foodList" :key="food.id">
            <FoodCard
              :food="food"
              :allergen-labels="allergenLabels"
              :local-deletable="localDeleteVisibility(food.client_uuid)"
              :can-upload-image="canUploadImage(food.client_uuid)"
              :is-uploading-image="isUploadingImage"
              :is-uploading-this-image="isUploadingImage && uploadingFoodId === food.id"
              @edit="openEdit"
              @delete="handleDelete"
              @upload-image="(file) => handleUploadImage(food.id, file)"
            />
          </li>
        </ul>

        <ul
          v-else
          class="bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden divide-y divide-gray-100 dark:divide-zinc-700"
        >
          <li v-for="food in foodList" :key="food.id">
            <FoodListItem
              :food="food"
              :allergen-labels="allergenLabels"
              :local-deletable="localDeleteVisibility(food.client_uuid)"
              :can-upload-image="canUploadImage(food.client_uuid)"
              :is-uploading-image="isUploadingImage"
              :is-uploading-this-image="isUploadingImage && uploadingFoodId === food.id"
              @edit="openEdit"
              @delete="handleDelete"
              @upload-image="(file) => handleUploadImage(food.id, file)"
            />
          </li>
        </ul>
      </div>
    </div>

    <BasePagination
      :total="totalItems"
      :page-size="queryParams.per_page || 12"
      v-model:current-page="queryParams.page!"
      theme="indigo"
      @change="changePage"
    />

    <FoodFormDialog
      v-model="showFormDialog"
      :edit-data="editingFood"
      :loading="isFormSubmitting"
      :can-attach-image="canAttachImageOnCreate"
      :vendors="vendors"
      :categories="categories"
      :allergen-options="allergenOptions"
      @submit="submitForm"
    />

    <button type="button" aria-label="新增食物" @click="openCreate()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
