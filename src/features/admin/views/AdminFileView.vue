<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'

import { useAdminFile } from '../composables/useAdminFile'
import type { FileBoundStatus } from '../types'

const {
  isLoading,
  isPurging,
  isDeleting,
  deletingFileId,
  list,
  total,
  queryParams,
  currentPageOrphanCount,
  headerSummary,
  changePage,
  setBoundStatus,
  deleteFile,
  purgeOrphans,
} = useAdminFile()

const boundStatusOptions: { label: string; value: FileBoundStatus }[] = [
  { label: '全部', value: 'all' },
  { label: '孤兒', value: 'orphan' },
  { label: '已綁定', value: 'bound' },
]

const isFileOperationInProgress = computed(() => {
  return isPurging.value || isDeleting.value
})
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="檔案管理"
      subtitle="管理系統所有上傳檔案，清除未綁定的孤兒檔案"
      icon="🗂️"
      theme="orange"
      layout="center"
    />

    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="space-y-1">
        <span class="text-sm text-gray-700 dark:text-zinc-300 font-medium">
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
        <el-segmented
          :model-value="queryParams.bound_status ?? 'all'"
          :options="boundStatusOptions"
          aria-label="檔案綁定狀態篩選"
          :disabled="isLoading || isFileOperationInProgress"
          @change="(value: FileBoundStatus) => setBoundStatus(value)"
        />

        <el-button
          v-if="queryParams.bound_status === 'orphan' && total > 0"
          type="warning"
          size="small"
          :loading="isPurging"
          :disabled="isLoading || isDeleting"
          :icon="'i-ep-delete'"
          @click="purgeOrphans"
        >
          清除孤兒檔案 ({{ total }})
        </el-button>
      </div>
    </div>

    <div
      class="relative min-h-100 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4"
    >
      <BaseLoading
        :active="isLoading || isPurging || isDeleting"
        :text="isPurging ? '清除孤兒檔案中...' : isDeleting ? '刪除檔案中...' : '載入資料中...'"
        theme="orange"
      />

      <el-table
        v-if="!isLoading || list.length > 0"
        :data="list"
        style="width: 100%"
        class="custom-table"
        :header-cell-style="{
          background: 'transparent',
          color: '#9CA3AF',
          fontWeight: 'bold',
        }"
      >
        <el-table-column label="ID" prop="id" width="70" />

        <el-table-column label="檔名" min-width="180">
          <template #default="{ row }">
            <span class="text-sm text-gray-700 dark:text-zinc-300 break-all">
              {{ row.filename ?? '（無原始檔名）' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="狀態" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_bound ? 'success' : 'warning'" size="small" effect="light" round>
              {{ row.is_bound ? '已綁定' : '孤兒' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="預覽" width="80" align="center">
          <template #default="{ row }">
            <a
              :href="resolveApiUrl(row.url)"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`預覽檔案 ${row.filename ?? row.id}`"
              class="text-blue-500 hover:text-blue-700"
            >
              <el-icon>
                <i-ep-picture />
              </el-icon>
            </a>
          </template>
        </el-table-column>

        <el-table-column label="上傳時間" width="120">
          <template #default="{ row }">
            <span class="text-xs text-gray-500">
              {{ row.created_at?.split('T')[0] }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="80" align="right">
          <template #default="{ row }">
            <button
              type="button"
              :disabled="isLoading || isPurging || isDeleting"
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-gray-400 transition-colors hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
              :title="deletingFileId === row.id ? '刪除中' : '刪除'"
              :aria-label="`刪除檔案 ${row.filename ?? row.id}`"
              @click="deleteFile(row.id)"
            >
              <el-icon v-if="isDeleting && deletingFileId === row.id" class="is-loading">
                <i-ep-loading />
              </el-icon>

              <el-icon v-else>
                <i-ep-delete />
              </el-icon>
            </button>
          </template>
        </el-table-column>
      </el-table>

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
        title="沒有任何檔案"
        description="目前沒有符合篩選條件的檔案"
      />
    </div>

    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page ?? 20"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />
  </div>
</template>
