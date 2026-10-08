<script setup lang="ts">
import { describeAllergens } from '../utils/foodDisplay'
import type { FoodItem } from '../types'

const props = withDefaults(
  defineProps<{
    food: FoodItem
    /** 過敏原代碼 → 中文標籤（取自 /v1/options/，不寫死） */
    allergenLabels?: Record<string, string>
  }>(),
  { allergenLabels: () => ({}) },
)

const allergen = computed(() => describeAllergens(props.food.allergens, props.allergenLabels))
</script>

<template>
  <div class="space-y-1 text-[11px] leading-snug text-gray-500 dark:text-gray-400">
    <p v-if="food.category_name || food.caffeine != null" class="flex flex-wrap items-center gap-1">
      <span
        v-if="food.category_name"
        class="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-300 font-bold"
      >
        {{ food.category_name }}
      </span>
      <!-- 部分飲料的值來自標示上限，所以用「≤」，不寫成確切值 -->
      <span v-if="food.caffeine != null" class="tabular-nums">咖啡因 ≤{{ food.caffeine }}mg</span>
    </p>
    <!-- null（未知）與 []（來源標示沒有）必須分開顯示；null 絕不能呈現成安全 -->
    <p v-if="allergen.kind === 'unknown'" class="text-gray-400 dark:text-gray-500">
      過敏原：未提供（不代表沒有）
    </p>
    <p v-else-if="allergen.kind === 'none'">過敏原：來源標示無</p>
    <p v-else class="text-amber-700 dark:text-amber-400">
      過敏原：{{ allergen.labels.join('、') }}
    </p>
  </div>
</template>
