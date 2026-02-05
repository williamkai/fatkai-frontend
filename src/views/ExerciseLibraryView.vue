<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { ExerciseItem } from '@/api/exercise'

// 1. 引入剛剛做好的大腦 (Composable)
import { useExerciseList } from '@/composables/useExerciseList'

// 2. 引入 UI 元件
import ExerciseListToolbar from '@/components/Exercise/ExerciseListToolbar.vue'
import ExerciseCard from '@/components/Exercise/ExerciseCard.vue'
import ExerciseListItem from '@/components/Exercise/ExerciseListItem.vue'
import ExerciseFormDialog from '@/components/Exercise/ExerciseFormDialog.vue'

// 3. 使用邏輯
const {
  isLoading,
  exerciseList,
  totalItems,
  queryParams,
  fetchExercises,
  handleSearch,
  handleSortChange,
  changePage,
  handleDelete,
} = useExerciseList()

// 4. UI 專屬狀態
const viewMode = ref<'grid' | 'list'>('grid')
const showDialog = ref(false)
const editingItem = ref<ExerciseItem | null>(null)

// 5. 互動操作
const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: ExerciseItem) => {
  editingItem.value = item
  showDialog.value = true
}

const handleSuccess = () => {
  fetchExercises()
}

onMounted(() => {
  fetchExercises()
})
</script>

<template>
  <div class="space-y-6 pb-20">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
      <div class="flex items-center gap-3">
        <div
          class="p-3 bg-orange-100 dark:bg-orange-900/30 rounded-2xl text-orange-600 dark:text-orange-400"
        >
          <span class="text-2xl">💪</span>
        </div>
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            動作資料庫
          </h1>
          <p class="text-gray-500 dark:text-gray-400 text-sm font-medium">建立您的訓練動作與筆記</p>
        </div>
      </div>

      <button
        @click="openCreate"
        class="group relative inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-orange-600 text-white rounded-xl hover:bg-orange-700 transition-all duration-200 shadow-md shadow-orange-500/20 w-full sm:w-auto overflow-hidden active:scale-95"
      >
        <span class="relative font-bold text-sm tracking-wide">+ 新增動作</span>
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

    <div class="relative min-h-[300px]">
      <transition
        enter-active-class="transition-opacity duration-200"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-200"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isLoading"
          class="absolute inset-0 z-10 bg-white/60 dark:bg-zinc-900/60 backdrop-blur-[1px] rounded-xl flex items-start justify-center pt-20"
        >
          <div class="flex flex-col items-center gap-3">
            <div
              class="animate-spin inline-block w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full"
            ></div>
            <p class="text-xs font-bold text-orange-600 dark:text-orange-400 animate-pulse">
              搜尋中...
            </p>
          </div>
        </div>
      </transition>

      <div
        v-if="!isLoading && exerciseList.length === 0"
        class="py-20 text-center text-gray-400 bg-white dark:bg-zinc-800 rounded-xl border border-gray-100 dark:border-zinc-700 border-dashed"
      >
        <p class="text-4xl mb-4 grayscale opacity-50">🏋️‍♂️</p>
        <p>找不到相關動作</p>
        <button @click="openCreate" class="mt-4 text-orange-600 font-bold hover:underline">
          建立第一個動作？
        </button>
      </div>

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

    <div v-if="totalItems > 0" class="flex justify-center mt-8">
      <el-pagination
        background
        layout="prev, pager, next"
        :total="totalItems"
        :page-size="queryParams.per_page"
        :current-page="queryParams.page"
        @current-change="changePage"
        class="custom-pagination"
      />
    </div>

    <ExerciseFormDialog v-model="showDialog" :edit-data="editingItem" @success="handleSuccess" />
  </div>
</template>

<style scoped>
:deep(.el-pagination.is-background .el-pager li.is-active) {
  background-color: #ea580c !important; /* orange-600 */
}
</style>
