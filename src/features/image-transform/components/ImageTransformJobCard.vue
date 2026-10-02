<script setup lang="ts">
import { formatUtcIsoToLocalHm, formatUtcIsoToLocalYmd } from '@/core/utils/date'
import { IMAGE_TRANSFORM_STATUS_LABEL, IMAGE_TRANSFORM_STATUS_TAG_TYPE } from '../constants'
import type { ImageTransformRead } from '../types'
import { getJobStyleLabel } from '../utils/jobPreset'

const props = defineProps<{
  job: ImageTransformRead
  isDeleting?: boolean
  deleteDisabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'open', id: number): void
  (e: 'delete', id: number): void
}>()

// 有結果就用結果圖，否則用原圖
const thumbnailUrl = computed(() => props.job.result_url ?? props.job.source_url)
const styleLabel = computed(() => getJobStyleLabel(props.job))
const createdAtLabel = computed(
  () =>
    `${formatUtcIsoToLocalYmd(props.job.created_at)} ${formatUtcIsoToLocalHm(props.job.created_at)}`,
)
</script>

<template>
  <BaseCard no-padding>
    <!-- 開啟區域支援鍵盤（L-053）；刪除按鈕獨立放置，避免巢狀互動控制項 -->
    <div
      class="cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
      role="button"
      tabindex="0"
      :aria-label="`開啟轉換紀錄 #${job.id}`"
      @click="emit('open', job.id)"
      @keydown.enter.self.prevent="emit('open', job.id)"
      @keydown.space.self.prevent="emit('open', job.id)"
    >
      <div class="aspect-square bg-gray-50 dark:bg-zinc-900">
        <ImageTransformPicture :url="thumbnailUrl" :alt="`轉換紀錄 #${job.id}`" fit="cover" />
      </div>
      <div class="flex items-center justify-between gap-2 px-3 py-2">
        <div class="min-w-0">
          <p class="truncate text-sm font-bold text-gray-700 dark:text-gray-200">
            {{ styleLabel }}
          </p>
          <p class="truncate text-xs text-gray-400">{{ createdAtLabel }}</p>
        </div>
        <el-tag :type="IMAGE_TRANSFORM_STATUS_TAG_TYPE[job.status]" size="small">
          {{ IMAGE_TRANSFORM_STATUS_LABEL[job.status] }}
        </el-tag>
      </div>
    </div>
    <div class="flex items-center justify-between gap-2 px-3 pb-3">
      <span v-if="job.status === 'pending'" class="text-xs text-gray-400">處理中，暫不可刪除</span>
      <el-button
        class="ml-auto"
        type="danger"
        plain
        size="small"
        :loading="isDeleting"
        :disabled="job.status === 'pending' || deleteDisabled"
        :aria-label="`刪除轉換紀錄 #${job.id}`"
        @click="emit('delete', job.id)"
      >
        刪除
      </el-button>
    </div>
  </BaseCard>
</template>
