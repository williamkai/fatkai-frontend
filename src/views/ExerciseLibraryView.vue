<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { ExerciseItem } from '@/api/exercise'
import { useExerciseList } from '@/composables/useExerciseList'

// UI Components
import ExerciseListToolbar from '@/components/Exercise/ExerciseListToolbar.vue'
import ExerciseCard from '@/components/Exercise/ExerciseCard.vue'
import ExerciseListItem from '@/components/Exercise/ExerciseListItem.vue'
import ExerciseFormDialog from '@/components/Exercise/ExerciseFormDialog.vue'

// Base Components
import PageHeader from '@/components/Base/PageHeader.vue'
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue' // 新增引入

// Logic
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

// Local State
const viewMode = ref<'grid' | 'list'>('grid')
const showDialog = ref(false)
const editingItem = ref<ExerciseItem | null>(null)

// Handlers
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
      btn-label="新增動作"
      theme="orange"
      @action="openCreate"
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
  </div>
</template>
