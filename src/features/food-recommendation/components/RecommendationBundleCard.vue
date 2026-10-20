<script setup lang="ts">
import type { RecommendationBundle } from '../types'

defineProps<{
  bundle: RecommendationBundle
  /** 這組搭配的標題，例如「搭配 1 · 2 樣」 */
  title: string
}>()
</script>

<template>
  <div class="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
    <p class="font-bold text-slate-800">{{ title }}</p>
    <div>
      <p class="mb-1 text-xs font-bold text-slate-500">整組加總（整包）</p>
      <RecommendationNutrients :nutrients="bundle.totals" />
    </div>
    <ul class="space-y-2">
      <li v-for="item in bundle.items" :key="item.food_id" class="space-y-1">
        <p class="text-xs text-slate-500">1 包</p>
        <RecommendationFoodCardItem :card="item" />
      </li>
    </ul>
  </div>
</template>
