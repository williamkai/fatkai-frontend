<script setup lang="ts">
import type { BodyMetricListEntry } from '../types'

defineProps<{
  entries: BodyMetricListEntry[]
}>()

const emit = defineEmits<{
  (e: 'edit', entry: BodyMetricListEntry): void
  (e: 'delete', entry: BodyMetricListEntry): void
  (e: 'retry-blocked', clientUuid: string): void
}>()

const SYNC_STATUS_BADGE: Record<
  BodyMetricListEntry['syncStatus'],
  { label: string; class: string }
> = {
  synced: { label: '', class: '' },
  pending_create: {
    label: '待同步',
    class: 'bg-gray-100 text-gray-500 dark:bg-zinc-700 dark:text-gray-300',
  },
  pending_update: {
    label: '待同步',
    class: 'bg-gray-100 text-gray-500 dark:bg-zinc-700 dark:text-gray-300',
  },
  pending_delete: {
    label: '待同步刪除',
    class: 'bg-gray-100 text-gray-500 dark:bg-zinc-700 dark:text-gray-300',
  },
  conflict: {
    label: '此日期已有紀錄，請編輯修改日期後重試',
    class: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  },
  blocked: {
    label: '需先申請 BODY_METRIC 模組',
    class: 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300',
  },
}
</script>

<template>
  <div class="space-y-2">
    <BaseListItem
      v-for="entry in entries"
      :key="entry.key"
      class="rounded-2xl border border-gray-100 dark:border-zinc-700/50"
    >
      <template #prefix>
        <span class="text-xs font-mono text-gray-400 w-20">{{ entry.item.record_date }}</span>
      </template>

      <div class="flex items-center gap-3 flex-wrap">
        <div class="flex items-baseline gap-0.5">
          <span class="text-base font-black text-gray-800 dark:text-white">{{
            entry.item.weight
          }}</span>
          <span class="text-xs text-gray-400">kg</span>
        </div>
        <div v-if="entry.item.body_fat != null" class="flex items-baseline gap-0.5">
          <span class="text-sm font-bold text-pink-600 dark:text-pink-400">{{
            entry.item.body_fat
          }}</span>
          <span class="text-xs text-gray-400">%</span>
        </div>
        <div v-if="entry.item.tdee != null" class="hidden sm:flex items-baseline gap-0.5">
          <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400">{{
            Math.round(entry.item.tdee)
          }}</span>
          <span class="text-xs text-gray-400">kcal</span>
        </div>
        <span
          v-if="entry.syncStatus !== 'synced'"
          class="text-[10px] font-bold px-2 py-0.5 rounded-full"
          :class="SYNC_STATUS_BADGE[entry.syncStatus].class"
        >
          {{ SYNC_STATUS_BADGE[entry.syncStatus].label }}
        </span>
        <button
          v-if="entry.syncStatus === 'blocked'"
          type="button"
          class="text-[10px] font-bold text-red-600 dark:text-red-300 underline"
          @click="emit('retry-blocked', entry.clientUuid)"
        >
          重試
        </button>
      </div>

      <template #suffix>
        <BaseListActions @edit="emit('edit', entry)" @delete="emit('delete', entry)" />
      </template>
    </BaseListItem>
  </div>
</template>
