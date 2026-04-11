<script setup lang="ts">
defineProps<{
  /** 公開目錄下的圖片路徑，例如 /images/guide/GuideFoodLib/FoodLib.png */
  imageSrc: string
  /** 螢幕閱讀器用替代文字 */
  alt: string
}>()

defineSlots<{
  /** 圖片下方說明（可放多段文字） */
  caption?: () => unknown
}>()
</script>

<template>
  <figure
    class="mt-4 rounded-xl overflow-hidden border border-gray-100 dark:border-zinc-700 bg-gray-50/80 dark:bg-zinc-900/50"
  >
    <img
      :src="imageSrc"
      :alt="alt"
      loading="lazy"
      decoding="async"
      class="w-full max-h-[min(70vh,720px)] object-contain object-top mx-auto"
    />
    <figcaption
      v-if="$slots.caption"
      class="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 leading-relaxed border-t border-gray-100 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/80"
    >
      <slot name="caption" />
    </figcaption>
  </figure>
</template>
