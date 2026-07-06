<script setup lang="ts">
withDefaults(
  defineProps<{
    name: string
    brand?: string | null
    lines?: 1 | 2
    maxEm?: number
    tagClass?: string
  }>(),
  {
    lines: 2,
    maxEm: 10,
    tagClass: 'font-bold text-gray-900 dark:text-gray-100 leading-snug',
  },
)
</script>

<template>
  <div class="space-y-1 min-w-0">
    <FoodNameDisplay :name="name" :lines="lines" :max-em="maxEm" :tag-class="tagClass" />
    <span
      v-if="brand"
      class="inline-block w-fit max-w-full truncate px-1.5 py-0.5 bg-gray-100 dark:bg-zinc-700 text-gray-500 text-[10px] rounded"
      :title="brand"
    >
      {{ brand }}
    </span>
  </div>
</template>
