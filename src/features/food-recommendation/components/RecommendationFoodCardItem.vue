<script setup lang="ts">
import type { RecommendationFoodCard } from '../types'

const props = defineProps<{
  card: RecommendationFoodCard
  /** 可點選加入／移除 Selection（候選池使用） */
  selectable?: boolean
  selected?: boolean
  /** 顯示「不再推薦」標記按鈕 */
  blockable?: boolean
  /** 已標記為不再推薦（尚未送出） */
  marked?: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle', card: RecommendationFoodCard): void
  (e: 'toggle-block', card: RecommendationFoodCard): void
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
    <button
      v-if="blockable"
      type="button"
      :aria-pressed="!!marked"
      :data-test="`block-mark-${card.food_id}`"
      class="rounded-full border px-3 py-1 text-xs font-bold transition-colors"
      :class="
        marked
          ? 'border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300'
          : 'border-slate-200 text-slate-500 hover:border-rose-300 hover:text-rose-500 dark:border-zinc-700 dark:text-gray-400'
      "
      @click.stop="emit('toggle-block', card)"
      @keydown.enter.stop
      @keydown.space.stop
    >
      {{ marked ? '已標記不再推薦' : '不再推薦這個' }}
    </button>
    <p class="text-xs text-slate-500 dark:text-gray-400">
      每包 {{ card.total_servings }} 份，每份 {{ card.serving_amount }} {{ card.serving_unit }}
    </p>
  </div>
</template>
