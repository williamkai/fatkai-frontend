<script setup lang="ts">
import { useAdminFile } from '../composables/useAdminFile'

const { isLoading, files, orphanCount, deleteFile, purgeOrphans } = useAdminFile()

const apiBase = import.meta.env.VITE_API_BASE_URL || ''
const filePreviewUrl = (url: string) => `${apiBase}${url}`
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

    <div class="flex items-center justify-between">
      <span class="text-sm text-gray-500 dark:text-zinc-400">
        共 {{ files.length }} 個檔案，其中
        <span class="font-semibold text-orange-500">{{ orphanCount }}</span>
        個為孤兒檔案
      </span>
      <el-button
        v-if="orphanCount > 0"
        type="warning"
        size="small"
        :icon="'i-ep-delete'"
        @click="purgeOrphans"
      >
        清除孤兒檔案 ({{ orphanCount }})
      </el-button>
    </div>

    <div
      class="relative min-h-100 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4"
    >
      <BaseLoading :active="isLoading" text="載入資料中..." theme="orange" />

      <el-table
        v-if="!isLoading || files.length > 0"
        :data="files"
        style="width: 100%"
        class="custom-table"
        :header-cell-style="{ background: 'transparent', color: '#9CA3AF', fontWeight: 'bold' }"
      >
        <el-table-column label="ID" prop="id" width="70" />

        <el-table-column label="檔名" min-width="180">
          <template #default="{ row }">
            <span class="text-sm text-gray-700 dark:text-zinc-300 break-all">
              {{ row.filename ?? '（無原始檔名）' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="類型" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" type="info">{{ row.resource_type }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="狀態" width="90" align="center">
          <template #default="{ row }">
            <el-tag
              :type="row.is_bound ? 'success' : 'warning'"
              size="small"
              effect="light"
              round
            >
              {{ row.is_bound ? '已綁定' : '孤兒' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="預覽" width="80" align="center">
          <template #default="{ row }">
            <a :href="filePreviewUrl(row.url)" target="_blank" class="text-blue-500 hover:text-blue-700">
              <el-icon><i-ep-picture /></el-icon>
            </a>
          </template>
        </el-table-column>

        <el-table-column label="上傳時間" width="120">
          <template #default="{ row }">
            <span class="text-xs text-gray-500">{{ row.created_at?.split('T')[0] }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="80" :align="'right'">
          <template #default="{ row }">
            <button
              @click="deleteFile(row.id)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
              title="刪除"
            >
              <el-icon><i-ep-delete /></el-icon>
            </button>
          </template>
        </el-table-column>
      </el-table>

      <BaseEmptyState
        v-if="!isLoading && files.length === 0"
        title="沒有任何檔案"
        description="目前系統尚無上傳記錄"
      />
    </div>
  </div>
</template>
