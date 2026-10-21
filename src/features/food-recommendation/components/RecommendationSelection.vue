<script setup lang="ts">
import {
  SELECTION_QUANTITY_MAX,
  SELECTION_QUANTITY_MIN,
  SELECTION_QUANTITY_STEP,
} from '../constants'
import type { SelectionItem, SelectionSummary } from '../types'
import { formatAmount } from '../utils/format'

const props = defineProps<{
  items: SelectionItem[]
  summary: SelectionSummary
}>()

const emit = defineEmits<{
  (e: 'update:quantity', foodId: number, quantity: number): void
  (e: 'remove', foodId: number): void
}>()

function subtotalOf(foodId: number): SelectionSummary['rows'][number] | undefined {
  return props.summary.rows.find((row) => row.foodId === foodId)
}

function onQuantity(foodId: number, value: number | undefined): void {
  if (value !== undefined) emit('update:quantity', foodId, value)
}
</script>

<template>
  <section class="space-y-2" aria-label="已選擇">
    <h2 class="text-lg font-bold text-slate-800 dark:text-gray-100">已選擇</h2>
    <BaseEmptyState
      v-if="items.length === 0"
      title="還沒有選擇任何食物"
      description="點一下候選池的食物卡，或在推薦搭配按「整組加入」"
    />
    <ul v-else class="space-y-2">
      <li
        v-for="entry in items"
        :key="entry.card.food_id"
        class="rounded-2xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 space-y-2"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="min-w-0 truncate font-bold text-slate-800 dark:text-gray-100">
            {{ entry.card.name }}
          </p>
          <el-button size="small" text type="danger" @click="emit('remove', entry.card.food_id)">
            移除
          </el-button>
        </div>
        <div class="flex items-center gap-2">
          <el-input-number
            :model-value="entry.quantity"
            :min="SELECTION_QUANTITY_MIN"
            :max="SELECTION_QUANTITY_MAX"
            :step="SELECTION_QUANTITY_STEP"
            :precision="1"
            step-strictly
            size="small"
            :aria-label="`${entry.card.name} 的包數`"
            @update:model-value="
              (value: number | undefined) => onQuantity(entry.card.food_id, value)
            "
          />
          <span class="text-sm text-slate-500 dark:text-gray-400">包</span>
        </div>
        <p v-if="subtotalOf(entry.card.food_id)" class="text-xs text-slate-600 dark:text-gray-300">
          小計：{{ formatAmount(subtotalOf(entry.card.food_id)!.subtotal.calories) }} kcal · 蛋白質
          {{ formatAmount(subtotalOf(entry.card.food_id)!.subtotal.protein) }} g · 脂肪
          {{ formatAmount(subtotalOf(entry.card.food_id)!.subtotal.fat) }} g · 碳水
          {{ formatAmount(subtotalOf(entry.card.food_id)!.subtotal.carbohydrates) }} g
        </p>
      </li>
    </ul>
  </section>
</template>
