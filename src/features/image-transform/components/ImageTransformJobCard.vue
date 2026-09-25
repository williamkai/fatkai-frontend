<script setup lang="ts">
import { formatUtcIsoToLocalHm, formatUtcIsoToLocalYmd } from '@/core/utils/date'
import { IMAGE_TRANSFORM_STATUS_LABEL, IMAGE_TRANSFORM_STATUS_TAG_TYPE } from '../constants'
import type { ImageTransformRead } from '../types'

const props = defineProps<{
  job: ImageTransformRead
}>()

const emit = defineEmits<{
  (e: 'open', id: number): void
}>()

// 有結果就用結果圖，否則用原圖
const thumbnailUrl = computed(() => props.job.result_url ?? props.job.source_url)
const createdAtLabel = computed(
  () =>
    `${formatUtcIsoToLocalYmd(props.job.created_at)} ${formatUtcIsoToLocalHm(props.job.created_at)}`,
)
</script>

<template>
  <BaseCard no-padding class="cursor-pointer" @click="emit('open', job.id)">
    <div class="aspect-square bg-gray-50 dark:bg-zinc-900">
      <ImageTransformPicture :url="thumbnailUrl" :alt="`轉換紀錄 #${job.id}`" fit="cover" />
    </div>
    <div class="flex items-center justify-between gap-2 px-3 py-2">
      <span class="text-xs text-gray-400 truncate">{{ createdAtLabel }}</span>
      <el-tag :type="IMAGE_TRANSFORM_STATUS_TAG_TYPE[job.status]" size="small">
        {{ IMAGE_TRANSFORM_STATUS_LABEL[job.status] }}
      </el-tag>
    </div>
  </BaseCard>
</template>
