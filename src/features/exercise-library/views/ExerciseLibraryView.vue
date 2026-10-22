<script setup lang="ts">
const {
  isLoading,
  loadError,
  fetchExercises,
  exerciseList,
  totalItems,
  queryParams,
  handleSearch,
  changePage,
  handleDelete,
  showFormDialog,
  editingItem,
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
  uploadingExerciseId,
  handleUploadImage,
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
        本機優先瀏覽中：新增動作與未同步的本機草稿可直接編輯/刪除；已同步項目的編輯/刪除需要連線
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
    />

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="搜尋動作中..." theme="orange" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchExercises" />
      <BaseEmptyState
        v-else-if="!isLoading && exerciseList.length === 0"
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
        <ul
          v-if="viewMode === 'grid'"
          class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          <li v-for="item in exerciseList" :key="item.id">
            <ExerciseCard
              :exercise="item"
              :local-deletable="localDeleteVisibility(item.client_uuid)"
              :can-upload-image="canUploadImage(item.client_uuid)"
              :is-uploading-image="isUploadingImage"
              :is-uploading-this-image="isUploadingImage && uploadingExerciseId === item.id"
              @edit="openEdit"
              @delete="handleDelete"
              @upload-image="(file) => handleUploadImage(item.id, file)"
            />
          </li>
        </ul>

        <ul
          v-else
          class="bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden divide-y divide-gray-100 dark:divide-zinc-700"
        >
          <li v-for="item in exerciseList" :key="item.id">
            <ExerciseListItem
              :exercise="item"
              :local-deletable="localDeleteVisibility(item.client_uuid)"
              :can-upload-image="canUploadImage(item.client_uuid)"
              :is-uploading-image="isUploadingImage"
              :is-uploading-this-image="isUploadingImage && uploadingExerciseId === item.id"
              @edit="openEdit"
              @delete="handleDelete"
              @upload-image="(file) => handleUploadImage(item.id, file)"
            />
          </li>
        </ul>
      </div>
    </div>

    <BasePagination
      :total="totalItems"
      :page-size="queryParams.per_page || 12"
      v-model:current-page="queryParams.page!"
      theme="orange"
      @change="changePage"
    />

    <ExerciseFormDialog
      v-model="showFormDialog"
      :edit-data="editingItem"
      :loading="isFormSubmitting"
      :can-attach-image="canAttachImageOnCreate"
      @submit="submitForm"
    />
    <button type="button" aria-label="新增動作" @click="openCreate()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
