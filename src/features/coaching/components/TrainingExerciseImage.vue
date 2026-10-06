<script setup lang="ts">
import type { ImageInstance } from 'element-plus'
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import { resolveExercisePartIcon } from '@/features/exercise-library/constants/exercisePartIcons'

const props = defineProps<{
  name: string
  part: string | null
  imageUrl: string | null
}>()

const imageRef = ref<ImageInstance | null>(null)
const displayImage = computed<string>(() =>
  props.imageUrl ? resolveApiUrl(props.imageUrl) : resolveExercisePartIcon(props.part),
)
const isImage = computed<boolean>(() => isIconImageUrlString(displayImage.value))
const openPreview = (): void => imageRef.value?.showPreview()
</script>

<template>
  <div
    class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-3xl ring-1 ring-gray-200 dark:bg-zinc-900 dark:ring-zinc-700"
  >
    <el-image
      v-if="isImage"
      ref="imageRef"
      :src="displayImage"
      :preview-src-list="[displayImage]"
      preview-teleported
      loading="lazy"
      decoding="async"
      fit="contain"
      :alt="name"
      :aria-label="`檢視${name}圖片`"
      title="點擊檢視圖片"
      role="button"
      tabindex="0"
      class="h-full w-full cursor-zoom-in p-1 focus-visible:outline-2 focus-visible:outline-indigo-500 focus-visible:-outline-offset-2"
      @keydown.enter.prevent="openPreview"
      @keydown.space.prevent="openPreview"
    >
      <template #placeholder>
        <span
          class="block h-full w-full animate-pulse rounded-xl bg-indigo-50 dark:bg-indigo-500/15"
        />
      </template>
      <template #error>
        <span
          class="flex h-full w-full items-center justify-center"
          role="img"
          :aria-label="`${name}圖片無法載入`"
          >💪</span
        >
      </template>
    </el-image>
    <span v-else role="img" :aria-label="name">{{ displayImage }}</span>
  </div>
</template>
