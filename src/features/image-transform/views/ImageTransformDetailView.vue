<script setup lang="ts">
import { formatUtcIsoToLocalHm, formatUtcIsoToLocalYmd } from '@/core/utils/date'
import { resolveApiUrl } from '@/core/utils/url'
import {
  IMAGE_TRANSFORM_PARAM_LABEL,
  IMAGE_TRANSFORM_STATUS_LABEL,
  IMAGE_TRANSFORM_STATUS_TAG_TYPE,
} from '../constants'
import { useImageTransformDetail } from '../composables/useImageTransformDetail'
import type { UserParams } from '../types'
import { buildPresetQuery, getJobStyleLabel } from '../utils/jobPreset'

const route = useRoute()
const router = useRouter()
const jobId = Number(route.params.id)

const {
  job,
  isLoading,
  notFound,
  isPollInterrupted,
  isRefreshing,
  refreshJob,
  isDeleting,
  handleDelete,
} = useImageTransformDetail(jobId)

const createdAtLabel = computed(() =>
  job.value
    ? `${formatUtcIsoToLocalYmd(job.value.created_at)} ${formatUtcIsoToLocalHm(job.value.created_at)}`
    : '',
)
const styleLabel = computed(() => (job.value ? getJobStyleLabel(job.value) : ''))
const PARAM_KEYS: readonly (keyof UserParams)[] = ['strength', 'steps', 'guidance_scale', 'seed']
const paramItems = computed(() => {
  const params = job.value?.params
  if (!params) return []
  return PARAM_KEYS.map((key) => ({
    key,
    label: IMAGE_TRANSFORM_PARAM_LABEL[key],
    value: params[key],
  }))
})
// 處理中不提供；試跑、沒有風格或舊資料無法重現
const presetQuery = computed(() =>
  job.value && job.value.status !== 'pending' ? buildPresetQuery(job.value) : null,
)
const resultHref = computed(() =>
  job.value?.result_url ? resolveApiUrl(job.value.result_url) : '',
)

function goHome(): void {
  void router.push({ name: 'ImageTransformHome' })
}

function convertAgain(): void {
  if (!presetQuery.value) return
  void router.push({ name: 'ImageTransformHome', query: presetQuery.value })
}

// 刪除請求等待期間若已離開本頁，回應不應再把使用者導回列表
let isDisposed = false
onBeforeUnmount(() => {
  isDisposed = true
})

async function deleteJob(): Promise<void> {
  const deleted = await handleDelete()
  if (deleted && !isDisposed) void router.replace({ name: 'ImageTransformHome' })
}
</script>

<template>
  <div class="space-y-6 pb-10">
    <button
      type="button"
      class="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-600"
      @click="goHome"
    >
      <el-icon><i-ep-arrow-left /></el-icon>
      返回轉換紀錄
    </button>

    <div class="relative min-h-60">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="notFound"
        title="找不到這筆轉換紀錄"
        description="紀錄不存在，或不屬於你的帳號"
        action-label="回到轉換紀錄"
        @action="goHome"
      />

      <BaseCard v-else-if="job" :hoverable="false" class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h1 class="text-lg font-bold">轉換紀錄 #{{ job.id }}</h1>
            <el-tag type="info" size="small" effect="plain">{{ styleLabel }}</el-tag>
            <el-tag :type="IMAGE_TRANSFORM_STATUS_TAG_TYPE[job.status]" size="small">
              {{ IMAGE_TRANSFORM_STATUS_LABEL[job.status] }}
            </el-tag>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-sm text-gray-400">{{ createdAtLabel }}</span>
            <el-button
              type="danger"
              plain
              :loading="isDeleting"
              :disabled="job.status === 'pending'"
              :aria-label="`刪除轉換紀錄 #${job.id}`"
              :title="job.status === 'pending' ? '請等待轉換完成或失敗後再刪除' : undefined"
              @click="deleteJob"
            >
              刪除紀錄
            </el-button>
          </div>
        </div>

        <dl v-if="paramItems.length" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            v-for="item in paramItems"
            :key="item.key"
            class="rounded-lg bg-gray-50 px-3 py-2 dark:bg-zinc-900"
          >
            <dt class="text-xs text-gray-400">{{ item.label }}</dt>
            <dd class="font-mono text-sm text-gray-700 dark:text-gray-200">{{ item.value }}</dd>
          </div>
        </dl>

        <div v-if="job.status === 'pending'" class="space-y-4">
          <div
            class="relative aspect-square max-w-md mx-auto rounded-xl overflow-hidden bg-gray-50 dark:bg-zinc-900"
          >
            <ImageTransformPicture :url="job.source_url" alt="原圖" />
            <div
              class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-white"
            >
              <el-icon :size="32" class="is-loading"><i-ep-loading /></el-icon>
              <span class="text-sm">處理中，完成後會自動顯示結果</span>
            </div>
          </div>
          <div class="text-center space-y-2">
            <p class="text-sm text-gray-500">
              {{
                isPollInterrupted
                  ? '暫時無法更新處理狀態'
                  : '會定期自動檢查狀態，也可以手動重新整理'
              }}
            </p>
            <el-button :loading="isRefreshing" @click="refreshJob">
              <el-icon class="mr-1"><i-ep-refresh /></el-icon>
              重新整理
            </el-button>
          </div>
        </div>

        <div v-else-if="job.status === 'succeeded'" class="space-y-4">
          <ImageTransformCompare :source-url="job.source_url" :result-url="job.result_url" />
          <div v-if="resultHref || presetQuery" class="flex flex-wrap gap-2 justify-center">
            <el-button
              v-if="resultHref"
              tag="a"
              type="primary"
              :href="resultHref"
              target="_blank"
              rel="noopener"
            >
              開新分頁檢視／下載結果圖
            </el-button>
            <el-button v-if="presetQuery" @click="convertAgain">用相同設定再轉一次</el-button>
          </div>
        </div>

        <div v-else class="space-y-4">
          <el-alert
            type="error"
            :closable="false"
            show-icon
            :title="job.error_message || '轉換失敗'"
          />
          <div
            class="aspect-square max-w-md mx-auto rounded-xl overflow-hidden bg-gray-50 dark:bg-zinc-900"
          >
            <ImageTransformPicture :url="job.source_url" alt="原圖" />
          </div>
          <div class="flex flex-wrap gap-2 justify-center">
            <el-button type="primary" @click="goHome">重新上傳</el-button>
            <el-button v-if="presetQuery" @click="convertAgain">用相同設定再轉一次</el-button>
          </div>
        </div>
      </BaseCard>
    </div>
  </div>
</template>
