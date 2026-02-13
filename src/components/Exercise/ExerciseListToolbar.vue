<script setup lang="ts">
import { Sort } from '@element-plus/icons-vue'
import type { ExerciseScope } from '@/utils/types'
import BaseListToolbar from '@/components/Base/BaseListToolbar.vue'

// ==========================================
//  1. 定義介面
// ==========================================
interface Props {
  keyword?: string
  scope?: ExerciseScope
  sortBy?: string
  order?: string
  viewMode: 'grid' | 'list'
}

interface Emits {
  (e: 'update:keyword', val: string): void
  (e: 'update:scope', val: ExerciseScope): void
  (e: 'update:sortBy', val: string): void
  (e: 'update:order', val: string): void
  (e: 'update:viewMode', mode: 'grid' | 'list'): void
  (e: 'search'): void
  (e: 'sortChange'): void
}

const props = withDefaults(defineProps<Props>(), {
  keyword: '',
  scope: 'smart',
  sortBy: 'updated_at',
  order: 'desc',
})

const emit = defineEmits<Emits>()

// ==========================================
//  2. 設定檔 & 資料
// ==========================================
const BODY_PARTS = [
  { label: '全部', value: '' },
  { label: '胸部', value: '胸' },
  { label: '背部', value: '背' },
  { label: '腿部', value: '腿' },
  { label: '肩部', value: '肩' },
  { label: '手臂', value: '手' },
  { label: '核心', value: '核心' },
  { label: '有氧', value: '有氧' },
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

// ==========================================
//  3. 邏輯處理
// ==========================================

const handleChipClick = (part: string) => {
  emit('update:keyword', part)
  emit('search')
}

const handleToggleScope = () => {
  const scopes: ExerciseScope[] = ['smart', 'mine', 'all']
  const currentIdx = scopes.indexOf(props.scope || 'smart')
  const next = scopes[(currentIdx + 1) % 3] as ExerciseScope

  emit('update:scope', next)
  emit('search')
}

const handleSortChange = (val: string) => {
  emit('update:sortBy', val)
  emit('sortChange')
}

const handleToggleOrder = () => {
  const newOrder = props.order === 'asc' ? 'desc' : 'asc'
  emit('update:order', newOrder)
  emit('sortChange')
}
</script>

<template>
  <BaseListToolbar
    :keyword="keyword"
    :view-mode="viewMode"
    :placeholder="SCOPE_CONFIG[scope || 'smart'].placeholder"
    @update:keyword="emit('update:keyword', $event)"
    @update:view-mode="emit('update:viewMode', $event)"
    @search="emit('search')"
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
            <el-icon class="text-gray-400"><Sort /></el-icon>
          </template>
          <el-option label="最近更新" value="updated_at" />
          <el-option label="名稱" value="name" />
          <el-option label="部位" value="part" />
        </el-select>

        <div class="w-px h-4 bg-gray-200 dark:bg-zinc-700 mx-1"></div>

        <button
          @click="handleToggleOrder"
          class="p-2 text-gray-500 hover:text-orange-600 transition-colors"
        >
          <el-icon :class="{ 'rotate-180': order === 'asc' }" class="transition-transform">
            <Sort />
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
            v-for="part in BODY_PARTS"
            :key="part.label"
            @click="handleChipClick(part.value)"
            class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
            :class="
              keyword === part.value || (part.value === '' && keyword === '')
                ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-500/20'
                : 'bg-gray-50 dark:bg-zinc-900/50 text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-100 dark:hover:bg-zinc-700'
            "
          >
            {{ part.label }}
          </button>
        </div>
      </div>
    </template>
  </BaseListToolbar>
</template>

<style scoped>
/* 這裡保留一些特定的樣式修正，如果 BaseListToolbar 處理得夠好，這些也可以移除 */
.custom-select :deep(.el-select__wrapper) {
  box-shadow: none !important;
  background-color: transparent !important;
}
</style>
