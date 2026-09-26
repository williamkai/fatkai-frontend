<script setup lang="ts">
defineProps<{
  /** 公開目錄下的圖片路徑，例如 /images/guide/GuideFoodLib/FoodLib.webp */
  imageSrc: string
  /** 螢幕閱讀器用替代文字 */
  alt: string
}>()

defineSlots<{
  /** 圖片下方說明（可放多段文字） */
  caption?: () => unknown
}>()

const isExpanded = ref(false)
const captionId = `guide-caption-${useId()}`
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
      class="text-sm text-gray-600 dark:text-gray-300 leading-relaxed border-t border-gray-100 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/80"
    >
      <!-- Mobile: collapsible toggle (hidden on md+) -->
      <button
        type="button"
        class="md:hidden w-full flex items-center justify-between px-4 py-2.5 text-sm font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800/60 transition-colors active:bg-gray-100 dark:active:bg-zinc-800"
        :aria-expanded="isExpanded"
        :aria-controls="captionId"
        @click="isExpanded = !isExpanded"
      >
        <span class="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
          <el-icon><i-ep-info-filled /></el-icon>
          圖片說明
        </span>
        <el-icon
          class="text-gray-400 transition-transform duration-200"
          :class="{ 'rotate-180': isExpanded }"
        >
          <i-ep-arrow-down />
        </el-icon>
      </button>

      <!-- Content: toggleable on mobile, always visible on md+ -->
      <div
        :id="captionId"
        class="px-4 py-3 caption-body"
        :class="isExpanded ? 'block' : 'hidden md:block'"
      >
        <slot name="caption" />
      </div>
    </figcaption>
  </figure>
</template>

<style scoped>
/* Give numbered caption items more breathing room on mobile */
@media (max-width: 767px) {
  .caption-body :deep(p + p),
  .caption-body :deep(.space-y-2 > * + *) {
    margin-top: 0.625rem;
  }
}
</style>
