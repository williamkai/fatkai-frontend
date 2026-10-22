<script setup lang="ts">
import { useImageTransformCreate } from '../composables/useImageTransformCreate'
import { useImageTransformList } from '../composables/useImageTransformList'
import { parsePresetQuery } from '../utils/jobPreset'

const route = useRoute()
const router = useRouter()
const {
  list,
  total,
  queryParams,
  isLoading,
  loadError,
  fetchData,
  deletingId,
  handleDelete,
  isPendingLimitReached,
} = useImageTransformList()
// 從詳情頁「用相同設定再轉一次」回來時，query 帶著上次的風格與參數
const preset = parsePresetQuery(route.query)
const {
  selectedFile,
  previewUrl,
  styles,
  limits,
  isOptionsLoading,
  isOptionsError,
  styleId,
  params,
  isSubmitting,
  fetchOptions,
  selectStyle,
  resetParams,
  selectFile,
  clearFile,
  submit,
} = useImageTransformCreate(preset)

function goDetail(id: number): void {
  void router.push({ name: 'ImageTransformDetail', params: { id } })
}

async function handleSubmit(): Promise<void> {
  const job = await submit()
  if (job) goDetail(job.id)
}
</script>

<template>
  <div class="space-y-6 pb-10">
    <BasePageHeader
      title="圖片轉換"
      subtitle="上傳圖片，轉換成插畫風格"
      icon="/images/Image-conversion/changer.png"
      theme="indigo"
      layout="center"
    />

    <ImageTransformUploadForm
      v-model:params="params"
      :preview-url="previewUrl"
      :file-name="selectedFile?.name ?? null"
      :styles="styles"
      :limits="limits"
      :style-id="styleId"
      :is-options-loading="isOptionsLoading"
      :is-options-error="isOptionsError"
      :is-submitting="isSubmitting"
      :is-pending-limit-reached="isPendingLimitReached"
      :initial-advanced-open="preset !== null"
      @select="selectFile"
      @clear="clearFile"
      @select-style="selectStyle"
      @reset-params="resetParams"
      @retry-options="fetchOptions"
      @submit="handleSubmit"
    />

    <section class="space-y-4">
      <h2 class="text-lg font-bold">我的轉換紀錄</h2>
      <div class="relative min-h-40">
        <BaseLoading :active="isLoading" />

        <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
        <BaseEmptyState
          v-else-if="!isLoading && list.length === 0"
          title="還沒有任何轉換紀錄"
          description="上傳第一張圖片開始轉換"
        />

        <ul v-else class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          <li v-for="job in list" :key="job.id">
            <ImageTransformJobCard
              :job="job"
              :is-deleting="deletingId === job.id"
              :delete-disabled="deletingId !== null"
              @open="goDetail"
              @delete="handleDelete"
            />
          </li>
        </ul>

        <BasePagination
          :total="total"
          :page-size="queryParams.per_page || 20"
          v-model:current-page="queryParams.page!"
          @change="fetchData"
        />
      </div>
    </section>
  </div>
</template>
