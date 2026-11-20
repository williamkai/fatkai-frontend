<script setup lang="ts">
import type { CategoryTransactionFilter } from '../types'

defineProps<{
  visible: boolean
  filter: CategoryTransactionFilter | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()
</script>

<template>
  <BaseSelectorDrawer
    :visible="visible"
    title="分類交易明細"
    close-label="關閉明細"
    @update:visible="emit('update:visible', $event)"
  >
    <template #title>
      <span v-if="filter" class="truncate">
        {{ filter.categoryName }}
        <span class="text-xs font-normal text-(--text-secondary)">
          {{ filter.startDate }} ~ {{ filter.endDate }}
        </span>
      </span>
    </template>
    <!-- 每次開啟都重新建立內容，才會依該次條件重新讀取（線上打 API／PWA 讀本機鏡像） -->
    <CategoryTransactionList
      v-if="visible && filter"
      :key="JSON.stringify(filter)"
      :filter="filter"
    />
  </BaseSelectorDrawer>
</template>
