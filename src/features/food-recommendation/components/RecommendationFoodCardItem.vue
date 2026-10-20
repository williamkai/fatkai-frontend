<script setup lang="ts">
import type { RecommendationFoodCard } from '../types'

defineProps<{
  card: RecommendationFoodCard
}>()
</script>

<template>
  <div class="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-bold text-slate-800 truncate">{{ card.name }}</p>
        <p v-if="card.source_label" class="text-xs text-slate-500 truncate">
          {{ card.source_label }}
        </p>
      </div>
      <span v-if="card.category_name" class="shrink-0 text-xs text-slate-500">
        {{ card.category_name }}
      </span>
    </div>
    <RecommendationNutrients :nutrients="card.package_nutrition" />
    <p class="text-xs text-slate-500">
      整包含 {{ card.total_servings }} 份（每份 {{ card.serving_amount }} {{ card.serving_unit }}）
    </p>
  </div>
</template>
