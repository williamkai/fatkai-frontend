<script setup lang="ts">
import type { BodyMetricItem } from '../types'
import ListActions from '@/components/Base/ListActions.vue'
import BaseListItem from '@/components/Base/BaseListItem.vue'

defineProps<{
  items: BodyMetricItem[]
}>()

const emit = defineEmits<{
  (e: 'edit', item: BodyMetricItem): void
  (e: 'delete', item: BodyMetricItem): void
}>()
</script>

<template>
  <div class="space-y-2">
    <BaseListItem
      v-for="item in items"
      :key="item.id"
      class="rounded-2xl border border-gray-100 dark:border-zinc-700/50"
    >
      <template #prefix>
        <span class="text-xs font-mono text-gray-400 w-20">{{ item.record_date }}</span>
      </template>

      <div class="flex items-center gap-3">
        <div class="flex items-baseline gap-0.5">
          <span class="text-base font-black text-gray-800 dark:text-white">{{ item.weight }}</span>
          <span class="text-xs text-gray-400">kg</span>
        </div>
        <div v-if="item.body_fat" class="flex items-baseline gap-0.5">
          <span class="text-sm font-bold text-pink-600 dark:text-pink-400">{{
            item.body_fat
          }}</span>
          <span class="text-xs text-gray-400">%</span>
        </div>
        <div v-if="item.tdee" class="hidden sm:flex items-baseline gap-0.5">
          <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400">{{
            Math.round(item.tdee)
          }}</span>
          <span class="text-xs text-gray-400">kcal</span>
        </div>
      </div>

      <template #suffix>
        <ListActions @edit="emit('edit', item)" @delete="emit('delete', item)" />
      </template>
    </BaseListItem>
  </div>
</template>
