<script setup lang="ts">
import type { FoodScope } from '../types'

interface Props {
  keyword?: string
  scope?: FoodScope
  sortBy?: string
  order?: string
  viewMode: 'grid' | 'list'
}

const props = withDefaults(defineProps<Props>(), {
  keyword: '',
  scope: 'smart',
  sortBy: 'updated_at',
  order: 'desc',
})

const emit = defineEmits<{
  (e: 'update:keyword', val: string): void
  (e: 'update:scope', val: FoodScope): void
  (e: 'update:sortBy', val: string): void
  (e: 'update:order', val: string): void
  (e: 'update:viewMode', mode: 'grid' | 'list'): void
  (e: 'search'): void
}>()

const SCOPE_CONFIG: Record<FoodScope, { label: string; desc: string; placeholder: string }> = {
  smart: { label: '✨ 智慧', desc: '優先顯示我的資料', placeholder: '搜尋食物...' },
  mine: { label: '👤 我的', desc: '只顯示我的自訂食物', placeholder: '搜尋我的自訂食物...' },
  all: { label: '🌐 全部', desc: '搜尋完整資料庫', placeholder: '搜尋全部...' },
}

let searchTimeout: ReturnType<typeof setTimeout>

const triggerSearch = async (immediate = false) => {
  clearTimeout(searchTimeout)

  await nextTick()

  if (immediate) {
    emit('search')
  } else {
    searchTimeout = setTimeout(() => {
      emit('search')
    }, 500)
  }
}

onBeforeUnmount(() => {
  clearTimeout(searchTimeout)
})

const handleKeywordInput = (val: string) => {
  emit('update:keyword', val)
  triggerSearch(val === '')
}

const handleToggleScope = () => {
  const scopes: FoodScope[] = ['smart', 'mine', 'all']
  const idx = scopes.indexOf(props.scope)
  emit('update:scope', scopes[(idx + 1) % 3] as FoodScope)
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
    :placeholder="SCOPE_CONFIG[scope].placeholder"
    @update:keyword="handleKeywordInput"
    @update:view-mode="emit('update:viewMode', $event)"
    @search="triggerSearch(true)"
  >
    <template #search-append>
      <button
        type="button"
        class="text-xs font-bold px-3 py-1.5 rounded-lg transition-all active:scale-95"
        :class="
          scope === 'mine'
            ? 'bg-indigo-100 text-indigo-700'
            : 'bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:bg-gray-100'
        "
        @click="handleToggleScope"
      >
        {{ SCOPE_CONFIG[scope].label }}
      </button>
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
  </BaseListToolbar>
</template>

<style scoped>
:deep(.el-select__wrapper) {
  box-shadow: none !important;
  background-color: transparent !important;
}
</style>
