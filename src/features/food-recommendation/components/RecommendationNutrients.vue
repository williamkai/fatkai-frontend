<script setup lang="ts">
import type { NutrientAmounts } from '../types'
import { formatAmount } from '../utils/format'

defineProps<{
  nutrients: NutrientAmounts
}>()
</script>

<template>
  <dl class="grid grid-cols-4 gap-2 text-center text-xs">
    <div>
      <dt class="text-slate-500 dark:text-gray-400">整包熱量</dt>
      <dd class="font-bold text-slate-800 dark:text-gray-100">
        {{ formatAmount(nutrients.calories) }} kcal
      </dd>
    </div>
    <div>
      <dt class="text-slate-500 dark:text-gray-400">整包蛋白質</dt>
      <dd class="font-bold text-slate-800 dark:text-gray-100">
        {{ formatAmount(nutrients.protein) }} g
      </dd>
    </div>
    <div>
      <dt class="text-slate-500 dark:text-gray-400">整包脂肪</dt>
      <dd class="font-bold text-slate-800 dark:text-gray-100">
        {{ formatAmount(nutrients.fat) }} g
      </dd>
    </div>
    <div>
      <dt class="text-slate-500 dark:text-gray-400">整包碳水</dt>
      <dd class="font-bold text-slate-800 dark:text-gray-100">
        {{ formatAmount(nutrients.carbohydrates) }} g
      </dd>
    </div>
  </dl>
</template>
