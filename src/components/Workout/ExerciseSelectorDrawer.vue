<script setup lang="ts">
import { ref, watch } from 'vue'
import { Plus, Close } from '@element-plus/icons-vue'
import { useExerciseList } from '@/composables/useExerciseList'
import type { ExerciseItem } from '@/api/exercise'
import type { ExerciseScope } from '@/utils/types'
import ExerciseFormDialog from '@/components/Exercise/ExerciseFormDialog.vue'
import { ElMessage } from 'element-plus'
import BaseListItem from '@/components/Base/BaseListItem.vue'
import BaseListToolbar from '@/components/Base/BaseListToolbar.vue'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', item: ExerciseItem): void
}>()

const {
  exerciseList,
  queryParams,
  fetchExercises,
  isLoading,
  totalItems,
  changePage,
  handleSearch,
} = useExerciseList()

const showCreateDialog = ref(false)

const BODY_PARTS = [
  { label: '全部', value: '' },
  { label: '胸', value: '胸' },
  { label: '背', value: '背' },
  { label: '腿', value: '腿' },
  { label: '肩', value: '肩' },
  { label: '手', value: '手' },
  { label: '核心', value: '核心' },
  { label: '有氧', value: '有氧' },
]

const SCOPE_CONFIG: Record<ExerciseScope, { label: string; desc: string; placeholder: string }> = {
  smart: { label: '✨ 智慧', desc: '優先顯示我的動作', placeholder: '搜尋動作...' },
  mine: { label: '👤 我的', desc: '只顯示我的自訂動作', placeholder: '搜尋我的私房動作...' },
  all: { label: '🌐 全部', desc: '搜尋完整資料庫', placeholder: '搜尋完整資料庫...' },
}

// ==========================================
//  ✨ 核心搜尋邏輯 (與 FoodToolbar 統一)
// ==========================================

let searchTimeout: ReturnType<typeof setTimeout>

/**
 * 統一搜尋觸發器
 * @param immediate 是否立即執行 (點擊標籤、清除關鍵字、切換 Scope 時用)
 */
const triggerSearch = (immediate = false) => {
  clearTimeout(searchTimeout) // 殺掉計時器，防止「兩次查詢」

  if (immediate) {
    handleSearch()
  } else {
    searchTimeout = setTimeout(() => {
      handleSearch()
    }, 500)
  }
}

/**
 * 處理關鍵字輸入
 * 當點擊 X 清除時，val 會是空字串，觸發立即搜尋
 */
const onKeywordInput = (val: string) => {
  queryParams.keyword = val
  // 如果 val 為空 (點了 X)，立即搜尋；否則進入 500ms 防抖
  triggerSearch(val === '')
}

/**
 * 處理標籤點擊
 */
const handleChipClick = (part: string) => {
  if (queryParams.keyword === part) return
  queryParams.keyword = part
  triggerSearch(true) // 點擊標籤立即查詢
}

/**
 * 處理範圍切換
 */
const handleToggleScope = () => {
  const scopes: ExerciseScope[] = ['smart', 'mine', 'all']
  const currentIdx = scopes.indexOf(queryParams.scope || 'smart')
  queryParams.scope = scopes[(currentIdx + 1) % 3] as ExerciseScope
  triggerSearch(true) // 切換範圍立即查詢
}

// 監聽開啟：重置狀態並初始抓取
watch(
  () => props.visible,
  (val) => {
    if (val) {
      queryParams.keyword = ''
      queryParams.page = 1
      queryParams.scope = 'smart'
      fetchExercises()
    }
  },
)

const handleSelect = (ex: ExerciseItem) => {
  emit('select', ex)
  ElMessage.success({ message: `已加入：${ex.name}`, grouping: true })
}

const handleCreateSuccess = () => {
  fetchExercises()
  ElMessage.success('新動作建立成功')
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
    direction="btt"
    size="85%"
    :with-header="false"
    append-to-body
    class="!w-full md:!w-[500px] !left-auto !right-0 !rounded-t-[32px] no-header-drawer !bg-gray-50 dark:!bg-zinc-950"
  >
    <div class="flex flex-col h-full">
      <div
        class="flex-none bg-white dark:bg-zinc-900 rounded-t-[32px] rounded-b-[24px] shadow-sm z-20"
      >
        <div class="flex items-center justify-between px-6 pt-5 pb-2">
          <button
            @click="close"
            class="p-2 -ml-2 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-500 hover:bg-gray-200 transition-colors"
          >
            <el-icon class="text-xl"><Close /></el-icon>
          </button>
          <h2 class="font-bold text-lg text-gray-800 dark:text-white">選擇訓練動作</h2>
          <button
            @click="openCreateDialog"
            class="text-indigo-600 dark:text-indigo-400 font-bold text-sm px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 transition-all active:scale-95"
          >
            + 自定義
          </button>
        </div>

        <div class="mb-3">
          <BaseListToolbar
            :keyword="queryParams.keyword || ''"
            :placeholder="SCOPE_CONFIG[queryParams.scope || 'smart'].placeholder"
            :show-view-mode="false"
            class="!bg-black/5 dark:!bg-white/5 !border-none !p-1 !rounded-2xl"
            @update:keyword="onKeywordInput"
            @search="triggerSearch(true)"
          >
            <template #search-append>
              <button
                type="button"
                class="text-[10px] font-black px-2 py-1 rounded-lg bg-white/80 dark:bg-zinc-800 shadow-sm text-gray-500 uppercase tracking-tighter"
                @click="handleToggleScope"
              >
                {{ SCOPE_CONFIG[queryParams.scope || 'smart'].label }}
              </button>
            </template>
            <template #actions><span /></template>
          </BaseListToolbar>
        </div>

        <div class="flex gap-2 overflow-x-auto pb-3 no-scrollbar">
          <button
            v-for="part in BODY_PARTS"
            :key="part.label"
            @click="handleChipClick(part.value)"
            class="px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
            :class="
              queryParams.keyword === part.value ||
              (part.value === '' && queryParams.keyword === '')
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/30'
                : 'bg-white/50 dark:bg-white/5 text-gray-500 border-black/5 dark:border-white/5 hover:border-gray-300'
            "
          >
            {{ part.label }}
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-5 py-6 custom-scrollbar">
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-20">
          <div
            class="animate-spin w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full mb-4"
          ></div>
          <p class="text-xs text-gray-400">正在搜尋動作庫...</p>
        </div>

        <div v-else-if="exerciseList.length > 0" class="space-y-4">
          <div
            class="bg-white dark:bg-zinc-900 rounded-[24px] border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-sm"
          >
            <BaseListItem
              v-for="ex in exerciseList"
              :key="ex.id"
              class="cursor-pointer hover:bg-indigo-500/10 active:opacity-70 last:border-0 border-b border-gray-50 dark:border-zinc-800/50"
              @click="handleSelect(ex)"
            >
              <template #prefix>
                <div
                  class="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center text-lg"
                >
                  💪
                </div>
              </template>
              <div>
                <div class="font-bold text-gray-800 dark:text-white">{{ ex.name }}</div>
                <div
                  class="flex items-center gap-2 text-[10px] text-gray-400 mt-1 uppercase font-bold tracking-tight"
                >
                  <span class="bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded">{{
                    ex.part || '全身'
                  }}</span>
                  <span class="opacity-30">/</span>
                  <span>{{ ex.type || '自由重量' }}</span>
                </div>
              </div>
              <template #suffix>
                <el-icon class="text-gray-300"><Plus /></el-icon>
              </template>
            </BaseListItem>
          </div>
        </div>

        <div v-else class="text-center py-20 grayscale opacity-30">
          <div class="text-6xl mb-4">🏋️</div>
          <p class="text-gray-500 font-medium">找不到相關動作</p>
          <button
            @click="openCreateDialog"
            class="mt-2 text-indigo-600 text-sm font-bold hover:underline"
          >
            建立新動作？
          </button>
        </div>

        <div
          v-if="exerciseList.length > 0 && totalItems > (queryParams.per_page || 12)"
          class="flex justify-center pt-8 pb-10"
        >
          <el-pagination
            layout="prev, pager, next"
            size="small"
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
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

/* 自定義捲軸 */
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 10px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
}
</style>
