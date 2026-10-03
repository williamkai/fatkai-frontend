<script setup lang="ts">
import type { FoodScope } from '../types'

interface Props {
  keyword?: string
  scope?: FoodScope
  sortBy?: string
  order?: string
  viewMode?: 'grid' | 'list'
  showViewMode?: boolean
  /** 使用者在「飲食紀錄搜尋捷徑」設定的關鍵字，供食物庫沿用同一份偏好快速點選查詢 */
  dietSearchKeywords?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  keyword: '',
  scope: 'smart',
  sortBy: 'updated_at',
  order: 'desc',
  viewMode: 'list',
  showViewMode: true,
  dietSearchKeywords: () => [],
})

const emit = defineEmits<{
  (e: 'update:keyword', val: string): void
  (e: 'update:scope', val: FoodScope): void
  (e: 'update:sortBy', val: string): void
  (e: 'update:order', val: string): void
  (e: 'update:viewMode', mode: 'grid' | 'list'): void
  (e: 'search'): void
}>()

const SCOPE_CONFIG: Record<FoodScope, { label: string; placeholder: string }> = {
  smart: { label: '✨ 智慧', placeholder: '搜尋食物...' },
  mine: { label: '👤 我的', placeholder: '搜尋我的自訂食物...' },
  all: { label: '🌐 全部', placeholder: '搜尋全部...' },
  public: { label: '📖 僅公開', placeholder: '搜尋公開食物...' },
  unused_public: { label: '🆕 未用過', placeholder: '搜尋我還沒用過的公開食物...' },
}

const SCOPE_OPTIONS: FoodScope[] = ['smart', 'mine', 'all', 'public', 'unused_public']

const { schedule, flush } = useDebouncedCallback(() => {
  emit('search')
})

const triggerSearch = async (immediate = false) => {
  await nextTick()

  if (immediate) {
    flush()
  } else {
    schedule()
  }
}

const handleKeywordInput = (val: string) => {
  emit('update:keyword', val)
  triggerSearch(val === '')
}

const handleKeywordChipClick = (keyword: string) => {
  if (props.keyword === keyword) return
  emit('update:keyword', keyword)
  triggerSearch(true)
}

const handleScopeChange = (val: FoodScope) => {
  emit('update:scope', val)
  triggerSearch(true)
}

const handleSortChange = (val: string) => {
  emit('update:sortBy', val)
  triggerSearch(true)
}

const handleToggleOrder = () => {
  emit('update:order', props.order === 'asc' ? 'desc' : 'asc')
  triggerSearch(true)
}
</script>

<template>
  <BaseListToolbar
    :keyword="keyword"
    :view-mode="viewMode"
    :show-view-mode="showViewMode"
    :placeholder="SCOPE_CONFIG[scope].placeholder"
    @update:keyword="handleKeywordInput"
    @update:view-mode="emit('update:viewMode', $event)"
    @search="triggerSearch(true)"
  >
    <template #search-append>
      <el-select
        :model-value="scope"
        style="width: 112px"
        size="small"
        aria-label="搜尋範圍"
        @update:model-value="handleScopeChange"
      >
        <el-option
          v-for="option in SCOPE_OPTIONS"
          :key="option"
          :label="SCOPE_CONFIG[option].label"
          :value="option"
        />
      </el-select>
    </template>

    <template #actions>
      <div
        class="flex items-center bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 rounded-xl p-0.5 shadow-sm"
      >
        <el-select
          :model-value="sortBy"
          style="width: 110px"
          size="small"
          class="custom-select"
          @update:model-value="handleSortChange"
        >
          <template #prefix>
            <el-icon class="text-gray-400"><i-ep-sort /></el-icon>
          </template>
          <el-option label="最近更新" value="updated_at" />
          <el-option label="熱量" value="calories" />
          <el-option label="蛋白質" value="protein" />
        </el-select>

        <div class="w-px h-4 bg-gray-100 dark:bg-zinc-700 mx-1"></div>

        <button
          type="button"
          class="p-2 text-gray-400 hover:text-indigo-600 transition-colors active:scale-90"
          :aria-label="`切換排序方向（目前：${order === 'asc' ? '由低到高' : '由高到低'}）`"
          @click="handleToggleOrder"
        >
          <el-icon
            :class="{ 'rotate-180': order === 'asc' }"
            class="transition-transform duration-300"
          >
            <i-ep-sort />
          </el-icon>
        </button>
      </div>
    </template>

    <template v-if="dietSearchKeywords.length > 0" #bottom>
      <div class="flex gap-2 overflow-x-auto no-scrollbar">
        <button
          v-for="dietKeyword in dietSearchKeywords"
          :key="dietKeyword"
          type="button"
          @click="handleKeywordChipClick(dietKeyword)"
          class="px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
          :class="
            keyword === dietKeyword
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/30'
              : 'bg-white dark:bg-zinc-800 text-gray-500 border-gray-200 dark:border-zinc-700 hover:border-indigo-300'
          "
        >
          {{ dietKeyword }}
        </button>
      </div>
    </template>
  </BaseListToolbar>
</template>

<style scoped>
:deep(.el-select__wrapper) {
  box-shadow: none !important;
  background-color: transparent !important;
}
</style>
