<script setup lang="ts">
const {
  isLoading,
  exerciseList,
  totalItems,
  queryParams,
  fetchExercises,
  handleSearch,
  handleSortChange,
  handleDelete,
  showFormDialog,
  editingItem,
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
} = useExerciseLibraryPage()

const viewMode = ref<'grid' | 'list'>('grid')
</script>

<template>
  <div class="space-y-6 pb-20">
    <BasePageHeader
      title="動作資料庫"
      subtitle="建立您的訓練動作與筆記"
      icon="/images/library/ExerciseLib.png"
      theme="orange"
      layout="center"
    />

    <div class="flex items-center justify-between gap-2">
      <p
        v-if="shouldReadLocalMirror"
        class="text-xs text-amber-600 dark:text-amber-400 font-medium"
      >
        離線瀏覽中：僅能查看與新增，編輯請連線後再試；未同步的自訂動作若未被使用可直接刪除
      </p>
      <div v-else class="flex-1"></div>

      <button
        v-if="isPwaStandalone"
        type="button"
        aria-label="同步動作庫資料"
        :disabled="!isOnline || isSyncing"
        class="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
        @click="syncNow"
      >
        <el-icon :class="{ 'animate-spin': isSyncing }"><i-ep-refresh /></el-icon>
        {{ isSyncing ? '同步中...' : '同步伺服器資料' }}
      </button>
    </div>

    <ExerciseListToolbar
      v-model:keyword="queryParams.keyword"
      v-model:scope="queryParams.scope"
      v-model:sort-by="queryParams.sort_by"
      v-model:order="queryParams.order"
      v-model:view-mode="viewMode"
      @search="handleSearch"
      @sort-change="handleSortChange"
    />

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="搜尋動作中..." theme="orange" />

      <BaseEmptyState
        v-if="!isLoading && exerciseList.length === 0"
        icon="🏋️‍♂️"
        title="找不到相關動作"
        description="您可以調整搜尋關鍵字，或是直接新增一個"
        action-label="建立第一個動作？"
        theme="orange"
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
          <ExerciseCard
            v-for="item in exerciseList"
            :key="item.id"
            :exercise="item"
            :local-deletable="
              shouldReadLocalMirror ? isLocallyDeletable(item.client_uuid) : undefined
            "
            @edit="openEdit"
            @delete="handleDelete"
          />
        </div>

        <div
          v-else
          class="bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden"
        >
          <ExerciseListItem
            v-for="item in exerciseList"
            :key="item.id"
            :exercise="item"
            :local-deletable="
              shouldReadLocalMirror ? isLocallyDeletable(item.client_uuid) : undefined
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
      theme="orange"
      @change="fetchExercises"
    />

    <ExerciseFormDialog
      v-model="showFormDialog"
      :edit-data="editingItem"
      :loading="isFormSubmitting"
      @submit="submitForm"
    />
    <button type="button" aria-label="新增動作" @click="openCreate()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
