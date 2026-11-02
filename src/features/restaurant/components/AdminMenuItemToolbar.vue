<script setup lang="ts">
import type { MenuItemSortBy } from '../types'

defineProps<{
  keyword: string
  isActive: boolean | null
  sortBy: MenuItemSortBy
  order: 'asc' | 'desc'
}>()

const emit = defineEmits<{
  (e: 'update:keyword', value: string): void
  (e: 'update:isActive', value: boolean | null): void
  (e: 'update:sortBy', value: MenuItemSortBy): void
  (e: 'update:order', value: 'asc' | 'desc'): void
  (e: 'search'): void
}>()

type ActiveFilter = 'all' | 'active' | 'inactive'

const activeOptions: { label: string; value: ActiveFilter }[] = [
  { label: '全部', value: 'all' },
  { label: '啟用中', value: 'active' },
  { label: '已停用', value: 'inactive' },
]

const sortOptions: readonly { label: string; value: MenuItemSortBy }[] = [
  { label: '最近更新', value: 'updated_at' },
  { label: '名稱', value: 'name' },
  { label: '價格', value: 'price' },
]

const toFilter = (value: boolean | null): ActiveFilter =>
  value === null ? 'all' : value ? 'active' : 'inactive'

const onActiveChange = (value: ActiveFilter): void => {
  emit('update:isActive', value === 'all' ? null : value === 'active')
  emit('search')
}

const onSortChange = (value: MenuItemSortBy): void => {
  emit('update:sortBy', value)
  emit('search')
}

const onOrderChange = (value: 'asc' | 'desc'): void => {
  emit('update:order', value)
  emit('search')
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-3">
    <el-input
      :model-value="keyword"
      placeholder="搜尋菜色名稱..."
      clearable
      class="!w-60"
      aria-label="搜尋菜色名稱"
      @update:model-value="emit('update:keyword', $event)"
      @keyup.enter="emit('search')"
      @clear="emit('search')"
    />
    <el-button @click="emit('search')">搜尋</el-button>
    <el-segmented
      :model-value="toFilter(isActive)"
      :options="activeOptions"
      aria-label="依啟用狀態篩選"
      @change="(v: ActiveFilter) => onActiveChange(v)"
    />
    <el-select
      :model-value="sortBy"
      class="!w-32"
      aria-label="排序欄位"
      @change="(v: MenuItemSortBy) => onSortChange(v)"
    >
      <el-option v-for="o in sortOptions" :key="o.value" :label="o.label" :value="o.value" />
    </el-select>
    <el-select
      :model-value="order"
      class="!w-24"
      aria-label="排序方向"
      @change="(v: 'asc' | 'desc') => onOrderChange(v)"
    >
      <el-option label="遞減" value="desc" />
      <el-option label="遞增" value="asc" />
    </el-select>
  </div>
</template>
