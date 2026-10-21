<script setup lang="ts">
import type { RecommendationFoodCard } from '../types'

const props = defineProps<{
  card: RecommendationFoodCard
  /** 可點選加入／移除 Selection（候選池使用） */
  selectable?: boolean
  selected?: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle', card: RecommendationFoodCard): void
}>()

function onToggle(): void {
  if (props.selectable) emit('toggle', props.card)
}
</script>

<template>
  <div
    class="rounded-2xl border bg-white dark:bg-zinc-900 p-3 space-y-2"
    :class="[
      selected
        ? 'border-indigo-500 ring-2 ring-indigo-200 dark:ring-indigo-800'
        : 'border-slate-200 dark:border-zinc-700',
      selectable ? 'cursor-pointer' : '',
    ]"
    :role="selectable ? 'button' : undefined"
    :tabindex="selectable ? 0 : undefined"
    :aria-pressed="selectable ? !!selected : undefined"
    @click="onToggle"
    @keydown.enter.prevent="onToggle"
    @keydown.space.prevent="onToggle"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-bold text-slate-800 dark:text-gray-100 truncate">{{ card.name }}</p>
        <p v-if="card.source_label" class="text-xs text-slate-500 dark:text-gray-400 truncate">
          {{ card.source_label }}
        </p>
      </div>
      <div class="shrink-0 text-right">
        <span v-if="card.category_name" class="block text-xs text-slate-500 dark:text-gray-400">
          {{ card.category_name }}
        </span>
        <span
          v-if="selectable"
          class="block text-xs font-bold text-indigo-600 dark:text-indigo-400"
        >
          {{ selected ? '已加入' : '點一下加入' }}
        </span>
      </div>
    </div>
    <RecommendationNutrients :nutrients="card.package_nutrition" />
    <p class="text-xs text-slate-500 dark:text-gray-400">
      1 包（{{ card.total_servings }} 份，每份 {{ card.serving_amount }} {{ card.serving_unit }}）
    </p>
  </div>
</template>
