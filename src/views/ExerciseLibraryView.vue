<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { exerciseAPI, type ExerciseItem, type ExerciseQueryParams } from '@/api/exercise'
import { Search, Plus } from '@element-plus/icons-vue'

// --- 狀態定義 ---
const isLoading = ref(false)
const exercises = ref<ExerciseItem[]>([])
const total = ref(0)

const queryParams = reactive<ExerciseQueryParams>({
  page: 1,
  per_page: 12,
  keyword: '',
  scope: 'smart',
})

// --- 動作邏輯 ---
const fetchExercises = async () => {
  isLoading.value = true
  try {
    const res = await exerciseAPI.list(queryParams)
    if (res.result) {
      exercises.value = res.data.items
      total.value = res.data.pagination.total
    }
  } catch (err) {
    console.error(err)
  } finally {
    isLoading.value = false
  }
}

const handleSearch = () => {
  queryParams.page = 1
  fetchExercises()
}

const changePage = (page: number) => {
  queryParams.page = page
  fetchExercises()
}

// --- 初始化 ---
onMounted(() => {
  fetchExercises()
})
</script>

<template>
  <div class="space-y-6 pb-20">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
          <p class="text-gray-500 dark:text-gray-400 text-sm font-medium">管理您的訓練動作與筆記</p>
        </div>
      </div>

      <button
        class="px-6 py-2.5 bg-orange-600 text-white rounded-xl hover:bg-orange-700 font-bold shadow-lg shadow-orange-500/20 transition-all flex items-center gap-2"
      >
        <el-icon><Plus /></el-icon>
        <span>新增動作</span>
      </button>
    </div>

    <div
      class="bg-white dark:bg-zinc-800 p-2 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700"
    >
      <div
        class="flex items-center bg-gray-50 dark:bg-zinc-900/50 rounded-xl px-3 py-2 border border-gray-200 dark:border-zinc-700"
      >
        <el-icon class="text-gray-400 mr-2"><Search /></el-icon>
        <input
          v-model="queryParams.keyword"
          type="text"
          placeholder="搜尋動作名稱 (例如: 臥推)..."
          class="flex-1 bg-transparent border-none outline-none text-sm text-gray-700 dark:text-gray-200"
          @keyup.enter="handleSearch"
        />
      </div>
    </div>

    <div v-if="isLoading" class="py-20 text-center">
      <div
        class="animate-spin inline-block w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full"
      ></div>
    </div>

    <div v-else-if="exercises.length === 0" class="py-20 text-center text-gray-400">
      找不到相關動作
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="ex in exercises"
        :key="ex.id"
        class="bg-white dark:bg-zinc-800 p-5 rounded-2xl border border-gray-100 dark:border-zinc-700 hover:shadow-md transition-shadow group relative overflow-hidden"
      >
        <div class="flex justify-between items-start mb-2">
          <span
            class="text-xs font-bold px-2 py-1 rounded bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-gray-300"
          >
            {{ ex.part || '全身' }}
          </span>
          <span class="text-xs text-gray-400">{{ ex.type }}</span>
        </div>
        <h3 class="font-bold text-lg text-gray-900 dark:text-white mb-1">{{ ex.name }}</h3>
        <p class="text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
          {{ ex.description || '暫無描述' }}
        </p>
      </div>
    </div>

    <div v-if="total > 0" class="flex justify-center mt-8">
      <el-pagination
        background
        layout="prev, pager, next"
        :total="total"
        :page-size="queryParams.per_page"
        :current-page="queryParams.page"
        @current-change="changePage"
      />
    </div>
  </div>
</template>
