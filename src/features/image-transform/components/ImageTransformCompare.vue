<script setup lang="ts">
/**
 * 原圖／結果圖比較：並排或拖曳分隔線的前後比較滑桿。
 */
defineProps<{
  sourceUrl: string | null
  resultUrl: string | null
}>()

type CompareMode = 'side' | 'slider'
const mode = ref<CompareMode>('side')
const modeOptions: { label: string; value: CompareMode }[] = [
  { label: '並排', value: 'side' },
  { label: '滑桿', value: 'slider' },
]

/** 分隔線位置（%）：左側顯示原圖、右側顯示結果圖 */
const position = ref(50)
</script>

<template>
  <div class="space-y-3">
    <el-segmented v-model="mode" :options="modeOptions" aria-label="比較方式" />

    <div v-if="mode === 'side'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <figure class="space-y-2">
        <div class="aspect-square rounded-xl overflow-hidden bg-gray-50 dark:bg-zinc-900">
          <ImageTransformPicture :url="sourceUrl" alt="原圖" />
        </div>
        <figcaption class="text-center text-sm text-gray-500">原圖</figcaption>
      </figure>
      <figure class="space-y-2">
        <div class="aspect-square rounded-xl overflow-hidden bg-gray-50 dark:bg-zinc-900">
          <ImageTransformPicture :url="resultUrl" alt="結果圖" />
        </div>
        <figcaption class="text-center text-sm text-gray-500">結果圖</figcaption>
      </figure>
    </div>

    <div v-else class="space-y-2">
      <div
        class="relative aspect-square max-w-xl mx-auto rounded-xl overflow-hidden bg-gray-50 dark:bg-zinc-900 select-none"
      >
        <ImageTransformPicture :url="resultUrl" alt="結果圖" />
        <div class="absolute inset-0" :style="{ clipPath: `inset(0 ${100 - position}% 0 0)` }">
          <ImageTransformPicture :url="sourceUrl" alt="原圖" />
        </div>
        <div
          class="absolute inset-y-0 w-0.5 bg-white shadow pointer-events-none"
          :style="{ left: `${position}%` }"
        />
        <span class="absolute top-2 left-2 text-xs px-2 py-0.5 rounded bg-black/50 text-white">
          原圖
        </span>
        <span class="absolute top-2 right-2 text-xs px-2 py-0.5 rounded bg-black/50 text-white">
          結果圖
        </span>
        <input
          v-model.number="position"
          type="range"
          min="0"
          max="100"
          aria-label="比較分隔線位置"
          class="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
    </div>
  </div>
</template>
