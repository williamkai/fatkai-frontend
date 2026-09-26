<script setup lang="ts">
import { useImageTransformDetail } from '@/features/image-transform/composables/useImageTransformDetail'
import {
  IMAGE_TRANSFORM_STATUS_LABEL,
  IMAGE_TRANSFORM_STATUS_TAG_TYPE,
} from '@/features/image-transform/constants'

/**
 * 試跑結果：沿用使用者端詳情的讀取與輪詢（useImageTransformDetail）與原圖／結果比較元件。
 * jobId 只在建立時讀一次；換一筆試跑時由父層以 :key 重新建立元件。
 */
const props = defineProps<{
  jobId: number
}>()

const { job, isLoading, notFound, isPollInterrupted, isRefreshing, refreshJob } =
  useImageTransformDetail(props.jobId)
</script>

<template>
  <BaseCard :hoverable="false" class="relative min-h-40 space-y-4">
    <BaseLoading :active="isLoading" theme="indigo" />

    <el-alert v-if="notFound" type="error" :closable="false" show-icon title="找不到這筆試跑紀錄" />

    <template v-else-if="job">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h3 class="font-bold">試跑 #{{ job.id }}</h3>
          <el-tag :type="IMAGE_TRANSFORM_STATUS_TAG_TYPE[job.status]" size="small">
            {{ IMAGE_TRANSFORM_STATUS_LABEL[job.status] }}
          </el-tag>
        </div>
        <span v-if="job.params" class="font-mono text-xs text-gray-400">
          seed {{ job.params.seed }}
        </span>
      </div>

      <div v-if="job.status === 'pending'" class="space-y-2 text-center">
        <p class="text-sm text-gray-500">
          {{ isPollInterrupted ? '暫時無法更新處理狀態' : '處理中，完成後會自動顯示結果' }}
        </p>
        <el-button :loading="isRefreshing" @click="refreshJob">
          <el-icon class="mr-1"><i-ep-refresh /></el-icon>
          重新整理
        </el-button>
      </div>

      <el-alert
        v-else-if="job.status === 'failed'"
        type="error"
        :closable="false"
        show-icon
        :title="job.error_message || '轉換失敗'"
      />

      <ImageTransformCompare
        v-if="job.status !== 'pending'"
        :source-url="job.source_url"
        :result-url="job.result_url"
      />
    </template>
  </BaseCard>
</template>
