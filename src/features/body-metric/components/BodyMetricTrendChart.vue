<script setup lang="ts">
import type { BodyMetricItem } from '../types'

defineProps<{
  items: BodyMetricItem[]
  dateRange: { start: string; end: string }
}>()
</script>

<template>
  <div
    class="h-58 bg-gray-50 dark:bg-zinc-900/40 rounded-2xl border-2 border-dashed border-gray-200 dark:border-zinc-700 flex flex-col items-center justify-center gap-2 text-gray-400"
  >
    <span class="text-2xl">📈</span>
    <span class="text-sm font-bold">體重趨勢圖（開發中）</span>
    <span class="text-xs opacity-70">
      {{ items.length }} 筆資料 | {{ dateRange.start }} ~ {{ dateRange.end }}
    </span>
  </div>
</template>
