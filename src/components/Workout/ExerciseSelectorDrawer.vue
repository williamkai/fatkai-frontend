<script setup lang="ts">
import { ref, watch } from 'vue'
import { Search, Plus, Close } from '@element-plus/icons-vue'
import { useExerciseList } from '@/composables/useExerciseList'
import type { ExerciseItem } from '@/api/exercise'
import ExerciseFormDialog from '@/components/Exercise/ExerciseFormDialog.vue'
import { ElMessage } from 'element-plus'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', item: ExerciseItem): void
}>()

// 1. 使用 Composable 的完整功能
const {
  exerciseList,
  queryParams,
  fetchExercises,
  isLoading,
  totalItems,
  changePage,
  handleSearch, // 記得要用 handleSearch 才會重置頁碼
} = useExerciseList()

const showCreateDialog = ref(false)

// 2. 監聽開啟，自動抓資料
watch(
  () => props.visible,
  (val) => {
    if (val) {
      // 重置搜尋條件並抓取
      queryParams.keyword = ''
      queryParams.page = 1
      fetchExercises()
    }
  },
)

// 3. 搜尋優化 (防抖 Debounce)
let searchTimeout: ReturnType<typeof setTimeout>
watch(
  () => queryParams.keyword,
  () => {
    clearTimeout(searchTimeout)
    searchTimeout = setTimeout(() => {
      handleSearch()
    }, 500)
  },
)

const handleSelect = (ex: ExerciseItem) => {
  emit('select', ex)
  ElMessage.success(`已加入：${ex.name}`)
  // 這裡選擇不關閉視窗，讓使用者可以連續加入多個動作
  // 如果想選完就關，可以取消下面這行的註解
  // close()
}

const handleCreateSuccess = () => {
  fetchExercises() // 建立成功後，重新整理列表
  ElMessage.success('新動作建立成功，請點擊加入')
}

const openCreateDialog = () => {
  showCreateDialog.value = true
}

const close = () => {
  emit('update:visible', false)
}
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="close"
    title="選擇動作"
    direction="btt"
    size="85%"
    :with-header="false"
    append-to-body
    class="!w-full md:!w-[500px] !left-auto !right-0 !rounded-tl-3xl !rounded-l-2xl no-header-drawer !bg-gray-50 dark:!bg-zinc-950"
  >
    <div class="flex flex-col h-full bg-gray-50 dark:bg-zinc-950">
      <div
        class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 z-20"
      >
        <div class="flex items-center justify-between px-4 h-14">
          <button
            @click="close"
            class="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <el-icon class="text-xl text-gray-500"><Close /></el-icon>
          </button>

          <h2 class="font-bold text-lg dark:text-white">選擇訓練動作</h2>

          <button
            @click="openCreateDialog"
            class="text-sm font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1"
          >
            <el-icon><Plus /></el-icon> 自定義
          </button>
        </div>

        <div class="px-4 pb-3">
          <div class="relative group">
            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <el-icon class="text-gray-400 group-focus-within:text-indigo-500 transition-colors">
                <Search />
              </el-icon>
            </div>
            <input
              v-model="queryParams.keyword"
              type="text"
              class="block w-full pl-10 pr-3 py-2.5 border-none rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all text-sm font-medium"
              placeholder="搜尋動作 (如: 臥推、深蹲)..."
            />
          </div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-12 space-y-4">
          <div
            class="animate-spin w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full"
          ></div>
          <p class="text-xs text-gray-400 animate-pulse">正在搜尋動作庫...</p>
        </div>

        <div v-else-if="exerciseList.length > 0" class="space-y-2">
          <div
            v-for="ex in exerciseList"
            :key="ex.id"
            @click="handleSelect(ex)"
            class="p-4 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl flex justify-between items-center cursor-pointer hover:border-indigo-500 dark:hover:border-indigo-500 hover:shadow-md transition-all active:scale-[0.98] group"
          >
            <div>
              <div class="font-bold text-gray-800 dark:text-white text-base mb-1">
                {{ ex.name }}
              </div>
              <div class="flex items-center gap-2 text-xs text-gray-400">
                <span class="bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">{{
                  ex.part || '全身'
                }}</span>
                <span>·</span>
                <span>{{ ex.type || '自由重量' }}</span>
              </div>
            </div>
            <div
              class="w-8 h-8 rounded-full bg-gray-50 dark:bg-zinc-800 flex items-center justify-center text-gray-300 group-hover:bg-indigo-600 group-hover:text-white transition-colors"
            >
              <el-icon><Plus /></el-icon>
            </div>
          </div>
        </div>

        <div v-else class="text-center py-12 text-gray-400">
          <p class="text-4xl mb-4 grayscale opacity-50">🏋️</p>
          <p class="font-bold">找不到相關動作？</p>
          <p class="text-xs mt-1 mb-4">試試看不同的關鍵字，或是直接建立一個！</p>
          <button @click="openCreateDialog" class="text-indigo-600 font-bold hover:underline">
            建立新動作
          </button>
        </div>

        <div
          v-if="exerciseList.length > 0 && totalItems > (queryParams.per_page || 12)"
          class="flex justify-center pt-6 pb-4"
        >
          <el-pagination
            layout="prev, pager, next"
            small
            background
            :total="totalItems"
            :page-size="queryParams.per_page"
            :current-page="queryParams.page"
            @current-change="changePage"
          />
        </div>
      </div>
    </div>

    <ExerciseFormDialog
      v-model="showCreateDialog"
      :edit-data="null"
      @success="handleCreateSuccess"
    />
  </el-drawer>
</template>

<style scoped>
:deep(.el-drawer__body) {
  padding: 0;
}
</style>
