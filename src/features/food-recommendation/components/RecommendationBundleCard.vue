<script setup lang="ts">
import type { RecommendationBundle, RecommendationFoodCard } from '../types'

defineEmits<{
  (e: 'add-bundle', bundle: RecommendationBundle): void
  (e: 'toggle-block', card: RecommendationFoodCard): void
}>()

defineProps<{
  bundle: RecommendationBundle
  /** 這組搭配的標題，例如「組合 1」 */
  title: string
  /** 已標記為不再推薦的食物 ID；有提供才顯示標記按鈕 */
  markedIds?: readonly number[]
}>()
</script>

<template>
  <div
    class="rounded-2xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/30 p-4 space-y-3"
  >
    <div class="flex items-center justify-between gap-2">
      <p class="font-bold text-slate-800 dark:text-gray-100">{{ title }}</p>
      <el-button size="small" type="primary" plain @click="$emit('add-bundle', bundle)">
        {{ bundle.items.length > 1 ? '整組加入' : '加入' }}
      </el-button>
    </div>
    <div v-if="bundle.items.length > 1">
      <p class="mb-1 text-xs font-bold text-slate-500 dark:text-gray-400">整組加總（含購買包數）</p>
      <RecommendationNutrients :nutrients="bundle.totals" />
    </div>
    <ul class="space-y-2">
      <li v-for="item in bundle.items" :key="item.food_id" class="space-y-1">
        <p class="text-xs font-bold text-slate-500 dark:text-gray-400">
          {{ item.quantity > 1 ? `建議買 ${item.quantity} 包` : '1 包' }}
        </p>
        <RecommendationFoodCardItem
          :card="item"
          :blockable="markedIds !== undefined"
          :marked="markedIds?.includes(item.food_id)"
          @toggle-block="$emit('toggle-block', $event)"
        />
      </li>
    </ul>
  </div>
</template>
