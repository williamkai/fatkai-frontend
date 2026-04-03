<script setup lang="ts">
import type { ExerciseItem } from '../types'

const {
  isLoading,
  exerciseList,
  totalItems,
  queryParams,
  fetchExercises,
  handleSearch,
  handleSortChange,
  handleDelete,
} = useExerciseList()

const viewMode = ref<'grid' | 'list'>('grid')
const showDialog = ref(false)
const editingItem = ref<ExerciseItem | null>(null)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}
const openEdit = (item: ExerciseItem) => {
  editingItem.value = item
  showDialog.value = true
}
const handleSuccess = () => fetchExercises()
onMounted(() => {
  fetchExercises()
})
</script>

<template>
  <div class="space-y-6 pb-20">
    <PageHeader
      title="動作資料庫"
      subtitle="建立您的訓練動作與筆記"
      icon="💪"
      theme="orange"
      layout="center"
    />

    <ExerciseListToolbar
      v-model:keyword="queryParams.keyword"
      v-model:scope="queryParams.scope"
      v-model:sort-by="queryParams.sort_by"
      v-model:order="queryParams.order"
      v-model:view-mode="viewMode"
      @search="handleSearch"
      @sort-change="handleSortChange"
    />

    <div class="relative min-h-[300px]">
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

    <ExerciseFormDialog v-model="showDialog" :edit-data="editingItem" @success="handleSuccess" />
    <button
      @click="openCreate()"
      class="fixed bottom-6 right-4 z-50 w-14 h-14 flex items-center justify-center rounded-full active:scale-95 transition-all duration-300 bg-white/20 dark:bg-zinc-900/20 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.15)] text-gray-700 dark:text-gray-200 hover:bg-white/30 dark:hover:bg-zinc-900/30 hover:shadow-[0_10px_40px_rgba(0,0,0,0.2)]"
    >
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
