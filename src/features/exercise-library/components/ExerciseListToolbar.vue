<script setup lang="ts">
import { EXERCISE_PART_FILTER_KEYS } from '../constants/exercisePartIcons'
import type { ExerciseScope } from '../types'

interface Props {
  keyword?: string
  scope?: ExerciseScope
  sortBy?: string
  order?: string
  viewMode?: 'grid' | 'list'
  showViewMode?: boolean
}

interface Emits {
  (e: 'update:keyword', val: string): void
  (e: 'update:scope', val: ExerciseScope): void
  (e: 'update:sortBy', val: string): void
  (e: 'update:order', val: string): void
  (e: 'update:viewMode', mode: 'grid' | 'list'): void
  (e: 'search'): void
}

const props = withDefaults(defineProps<Props>(), {
  keyword: '',
  scope: 'smart',
  sortBy: 'updated_at',
  order: 'desc',
  viewMode: 'list',
  showViewMode: true,
})

const emit = defineEmits<Emits>()

const BODY_PARTS = [
  { label: '全部', value: '' },
  ...EXERCISE_PART_FILTER_KEYS.map((key) => ({ label: key, value: key })),
]

const SCOPE_CONFIG: Record<ExerciseScope, { label: string; desc: string; placeholder: string }> = {
  smart: {
    label: '✨ 智慧',
    desc: '推薦：自動合併公開與私人資料',
    placeholder: '搜尋動作 (優先顯示我的)...',
  },
  mine: {
    label: '👤 我的',
    desc: '過濾：只顯示我擁有的資料',
    placeholder: '搜尋我的私房動作...',
  },
  all: {
    label: '🌐 全部',
    desc: '搜尋：包含原始資料的所有結果',
    placeholder: '搜尋完整資料庫...',
  },
}

// 比照食物庫：輸入時 debounce 自動搜尋；其他操作用 flush 立即搜尋並取消等待中的那次，避免重複查詢。
const { schedule, flush: searchNow } = useDebouncedCallback(() => {
  emit('search')
})

const handleKeywordInput = (val: string): void => {
  emit('update:keyword', val)
  if (val === '') searchNow()
  else schedule()
}

/**
 * 部位快篩借用 keyword 欄位（會蓋掉使用者已輸入的自由文字搜尋）。
 * 這不是疏漏：後端 `/v1/exercises/` 只接受單一 keyword 參數，對 name／part／exercise_type
 * 做 ilike OR 比對，沒有獨立的 part 過濾參數（見 ExerciseQueryParams.keyword 註解）。
 * 若後端未來提供獨立 part 參數，這裡才需要改成兩個獨立欄位。
 */
const handleChipClick = (partValue: string): void => {
  if (props.keyword === partValue) return
  emit('update:keyword', partValue)
  searchNow()
}

const handleToggleScope = (): void => {
  const scopes: ExerciseScope[] = ['smart', 'mine', 'all']
  const currentIdx = scopes.indexOf(props.scope || 'smart')
  const next = scopes[(currentIdx + 1) % 3] as ExerciseScope

  emit('update:scope', next)
  searchNow()
}

const handleSortChange = (val: string): void => {
  emit('update:sortBy', val)
  searchNow()
}

const handleToggleOrder = (): void => {
  const newOrder = props.order === 'asc' ? 'desc' : 'asc'
  emit('update:order', newOrder)
  searchNow()
}
</script>

<template>
  <BaseListToolbar
    :keyword="keyword"
    :view-mode="viewMode"
    :show-view-mode="showViewMode"
    :placeholder="SCOPE_CONFIG[scope || 'smart'].placeholder"
    @update:keyword="handleKeywordInput"
    @update:view-mode="emit('update:viewMode', $event)"
    @search="searchNow"
  >
    <template #search-append>
      <el-tooltip :content="SCOPE_CONFIG[scope || 'smart'].desc" placement="top" :show-after="500">
        <button
          type="button"
          class="text-xs font-bold px-2 py-1 rounded transition-colors whitespace-nowrap"
          :class="
            scope === 'mine'
              ? 'bg-orange-100 text-orange-700'
              : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-zinc-700'
          "
          @click="handleToggleScope"
        >
          {{ SCOPE_CONFIG[scope || 'smart'].label }}
        </button>
      </el-tooltip>
    </template>

    <template #actions>
      <div
        class="flex items-center bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg p-0.5 shadow-sm"
      >
        <el-select
          :model-value="sortBy"
          placeholder="排序"
          style="width: 130px"
          class="custom-select"
          size="default"
          @update:model-value="handleSortChange"
        >
          <template #prefix>
            <el-icon class="text-gray-400"><i-ep-sort /></el-icon>
          </template>
          <el-option label="最近更新" value="updated_at" />
          <el-option label="名稱" value="name" />
          <el-option label="部位" value="part" />
        </el-select>

        <div class="w-px h-4 bg-gray-200 dark:bg-zinc-700 mx-1"></div>

        <button
          type="button"
          aria-label="切換排序方向"
          @click="handleToggleOrder"
          class="p-2 text-gray-500 hover:text-orange-600 transition-colors"
        >
          <el-icon :class="{ 'rotate-180': order === 'asc' }" class="transition-transform">
            <i-ep-sort />
          </el-icon>
        </button>
      </div>
    </template>

    <template #bottom>
      <div
        class="bg-white dark:bg-zinc-800 p-1.5 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 flex items-center gap-2 overflow-hidden"
      >
        <div class="flex-1 overflow-x-auto flex gap-1.5 custom-scrollbar pb-0.5 md:pb-0">
          <button
            v-for="partItem in BODY_PARTS"
            :key="partItem.label"
            type="button"
            @click="handleChipClick(partItem.value)"
            class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
            :class="
              keyword === partItem.value || (partItem.value === '' && !keyword)
                ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-500/20'
                : 'bg-gray-50 dark:bg-zinc-900/50 text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-100 dark:hover:bg-zinc-700'
            "
          >
            {{ partItem.label }}
          </button>
        </div>
      </div>
    </template>
  </BaseListToolbar>
</template>

<style scoped>
.custom-select :deep(.el-select__wrapper) {
  box-shadow: none !important;
  background-color: transparent !important;
}
</style>
