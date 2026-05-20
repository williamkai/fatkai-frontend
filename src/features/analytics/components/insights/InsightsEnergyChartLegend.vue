<script setup lang="ts">
import { INSIGHTS_BODY_CLASS } from '../../constants/insights-typography'
import type { InsightsChartLegendItem } from '../../utils/insightsChartOptions'

defineProps<{
  items: InsightsChartLegendItem[]
}>()
</script>

<template>
  <ul
    class="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 max-w-xl mx-auto list-none"
    :class="INSIGHTS_BODY_CLASS"
  >
    <li
      v-for="item in items"
      :key="item.name"
      class="flex items-center justify-center gap-2 min-w-0"
    >
      <span
        v-if="item.dashed"
        class="shrink-0 w-5 border-t-2 border-dashed bg-transparent"
        :style="{ borderColor: item.color }"
        aria-hidden="true"
      />
      <span
        v-else
        class="shrink-0 w-5 rounded-sm"
        :style="{
          backgroundColor: item.color,
          height: `${Math.max(item.strokeWidth, 2)}px`,
        }"
        aria-hidden="true"
      />
      <span class="text-gray-600 dark:text-zinc-300 truncate">{{ item.name }}</span>
    </li>
  </ul>
</template>
