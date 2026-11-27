<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'

import { useAdminFile } from '../composables/useAdminFile'
import type { AdminFileItem, FileBoundStatus, FileMediaType } from '../types'

const {
  isLoading,
  loadError,
  fetchData,
  isPurging,
  isDeleting,
  isUploading,
  isUpdatingPurpose,
  deletingFileId,
  list,
  total,
  queryParams,
  keywordInput,
  currentPageOrphanCount,
  headerSummary,
  changePage,
  setBoundStatus,
  setMediaType,
  searchByKeyword,
  uploadFile,
  copyFileUrl,
  setPurpose,
  deleteFile,
  purgeOrphans,
} = useAdminFile()

const boundStatusOptions: { label: string; value: FileBoundStatus }[] = [
  { label: '全部', value: 'all' },
  { label: '素材庫', value: 'library' },
  { label: '孤兒', value: 'orphan' },
  { label: '已綁定', value: 'bound' },
]

const mediaTypeOptions: { label: string; value: FileMediaType | 'all' }[] = [
  { label: '所有型別', value: 'all' },
  { label: '圖片', value: 'image' },
  { label: '影片', value: 'video' },
]

const fileInput = ref<HTMLInputElement | null>(null)
const previewFile = ref<AdminFileItem | null>(null)
const isPreviewVisible = ref(false)

const isFileOperationInProgress = computed(() => {
  return isPurging.value || isDeleting.value || isUploading.value || isUpdatingPurpose.value
})

const loadingText = computed(() => {
  if (isUploading.value) return '上傳中...'
  if (isPurging.value) return '清除孤兒檔案中...'
  if (isDeleting.value) return '刪除檔案中...'
  if (isUpdatingPurpose.value) return '更新用途中...'

  return '載入資料中...'
})

const previewUrl = computed(() => resolveApiUrl(previewFile.value?.url))

const isPreviewVideo = computed(() => previewFile.value?.file_type?.startsWith('video/') ?? false)

function openFilePicker(): void {
  fileInput.value?.click()
}

async function handleFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  // 先清空 input，否則連續選同一個檔案不會再觸發 change
  input.value = ''

  if (file) {
    await uploadFile(file)
  }
}

function openPreview(file: AdminFileItem): void {
  previewFile.value = file
  isPreviewVisible.value = true
}

function handleMediaTypeChange(value: FileMediaType | 'all'): void {
  setMediaType(value === 'all' ? null : value)
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="檔案管理"
      subtitle="上傳與管理站上靜態素材，複製網址即可在任何地方引用"
      icon="🗂️"
      theme="orange"
      layout="center"
    />

    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="space-y-1">
          <span class="text-sm font-medium text-gray-700 dark:text-zinc-300">
            {{ headerSummary }}
          </span>

          <p
            v-if="queryParams.bound_status === 'all' && currentPageOrphanCount > 0"
            class="text-xs text-gray-500 dark:text-zinc-400"
          >
            本頁有 {{ currentPageOrphanCount }} 個孤兒檔案
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp,image/avif,video/mp4,video/webm"
            class="hidden"
            @change="handleFileSelected"
          />

          <el-button
            type="primary"
            :loading="isUploading"
            :disabled="isLoading || isFileOperationInProgress"
            @click="openFilePicker"
          >
            上傳素材
          </el-button>

          <el-button
            v-if="queryParams.bound_status === 'orphan' && total > 0"
            type="warning"
            :loading="isPurging"
            :disabled="isLoading || isFileOperationInProgress"
            @click="purgeOrphans"
          >
            清除孤兒檔案 ({{ total }})
          </el-button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <el-segmented
          :model-value="queryParams.bound_status ?? 'all'"
          :options="boundStatusOptions"
          aria-label="檔案綁定狀態篩選"
          :disabled="isLoading || isFileOperationInProgress"
          @change="(value: FileBoundStatus) => setBoundStatus(value)"
        />

        <el-segmented
          :model-value="queryParams.media_type ?? 'all'"
          :options="mediaTypeOptions"
          aria-label="檔案型別篩選"
          :disabled="isLoading || isFileOperationInProgress"
          @change="handleMediaTypeChange"
        />

        <el-input
          v-model="keywordInput"
          placeholder="搜尋檔名"
          clearable
          class="w-full sm:w-60"
          :disabled="isLoading || isFileOperationInProgress"
          @keyup.enter="searchByKeyword"
          @clear="searchByKeyword"
        >
          <template #append>
            <el-button
              aria-label="搜尋檔名"
              :disabled="isLoading || isFileOperationInProgress"
              @click="searchByKeyword"
            >
              <el-icon><i-ep-search /></el-icon>
            </el-button>
          </template>
        </el-input>
      </div>
    </div>

    <div
      class="relative min-h-100 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading
        :active="isLoading || isFileOperationInProgress"
        :text="loadingText"
        theme="orange"
      />

      <div
        v-if="list.length > 0"
        class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
      >
        <AdminFileCard
          v-for="file in list"
          :key="file.id"
          :file="file"
          :disabled="isLoading || isFileOperationInProgress"
          :is-deleting="isDeleting && deletingFileId === file.id"
          @copy="copyFileUrl"
          @preview="openPreview"
          @update-purpose="setPurpose"
          @delete="deleteFile"
        />
      </div>

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        title="沒有任何檔案"
        description="目前沒有符合篩選條件的檔案，可直接上傳新的素材"
      />
    </div>

    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page ?? 24"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />

    <el-dialog
      v-model="isPreviewVisible"
      :title="previewFile?.filename ?? '檔案預覽'"
      width="min(90vw, 800px)"
      class="app-custom-dialog"
      align-center
    >
      <div v-if="previewFile" class="space-y-3">
        <video
          v-if="isPreviewVideo"
          :src="previewUrl"
          class="max-h-[70vh] w-full rounded-lg bg-black"
          controls
          playsinline
        />

        <img
          v-else
          :src="previewUrl"
          :alt="previewFile.filename ?? '檔案預覽'"
          class="max-h-[70vh] w-full rounded-lg object-contain"
        />

        <div class="flex items-center gap-2">
          <el-input :model-value="previewUrl" readonly class="flex-1" />

          <el-button type="primary" @click="copyFileUrl(previewFile)">複製網址</el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>
