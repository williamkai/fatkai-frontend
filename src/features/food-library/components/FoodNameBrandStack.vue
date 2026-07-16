<script setup lang="ts">
withDefaults(
  defineProps<{
    name: string
    brand?: string | null
    lines?: 1 | 2
    maxEm?: number
    tagClass?: string
    /**
     * 名稱區塊最小高度（Tailwind class，如 'min-h-9'）。
     * 用於橫向 list 場景：品名長度不一時，讓單行與換行的名稱都能對齊固定高度，
     * 避免單筆品名較長時撐高、破壞整列對齊。不傳則不限制高度（維持原本行為，例如卡片版）。
     */
    nameMinHeightClass?: string
  }>(),
  {
    lines: 2,
    maxEm: 15,
    tagClass: 'font-bold text-gray-900 dark:text-gray-100 leading-snug',
  },
)
</script>

<template>
  <div class="space-y-1 min-w-0">
    <div :class="['flex flex-col justify-center', nameMinHeightClass]">
      <FoodNameDisplay :name="name" :lines="lines" :max-em="maxEm" :tag-class="tagClass" />
    </div>
    <span
      v-if="brand"
      class="inline-block w-fit max-w-full truncate px-1.5 py-0.5 bg-gray-100 dark:bg-zinc-700 text-gray-500 text-[10px] rounded"
      :title="brand"
    >
      {{ brand }}
    </span>
  </div>
</template>
