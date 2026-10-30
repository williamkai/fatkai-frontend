<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { useAdminNotePublic } from '../composables/useAdminNotePublic'

const {
  isLoading,
  loadError,
  fetchData,
  isTakingDown,
  takingDownNoteId,
  list,
  total,
  queryParams,
  handleSearch,
  changePage,
  takeDownNote,
} = useAdminNotePublic()
</script>

<template>
  <div class="space-y-6">
    <BaseListToolbar
      :keyword="queryParams.keyword ?? ''"
      placeholder="搜尋標題或內容關鍵字..."
      :show-view-mode="false"
      @update:keyword="queryParams.keyword = $event"
      @search="handleSearch"
    />

    <div
      class="relative min-h-100 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4"
    >
      <BaseLoading :active="isLoading" text="載入資料中..." theme="indigo" />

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
        <el-table-column label="作者" min-width="150">
          <template #default="{ row }">
            <div class="flex flex-col">
              <span class="font-bold text-gray-900 dark:text-white">{{
                row.author_nickname || '未設定暱稱'
              }}</span>
              <span class="text-xs text-gray-400">user_id: {{ row.user_id }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="標題" min-width="180">
          <template #default="{ row }">
            <span class="text-sm font-bold text-gray-700 dark:text-zinc-300">{{ row.title }}</span>
            <p class="text-xs text-gray-400 line-clamp-1">{{ row.content_preview }}</p>
          </template>
        </el-table-column>

        <el-table-column label="標籤" min-width="140">
          <template #default="{ row }">
            <div class="flex flex-wrap gap-1">
              <span
                v-for="tag in row.tags ?? []"
                :key="tag"
                class="text-[10px] bg-gray-100 dark:bg-zinc-800 text-gray-500 px-2 py-0.5 rounded-md font-bold whitespace-nowrap"
              >
                #{{ tag.trim() }}
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="更新時間" width="120">
          <template #default="{ row }">
            <span class="text-xs text-gray-500">{{
              row.updated_at ? toTpeCalendarDateYmd(row.updated_at) : ''
            }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100" align="right">
          <template #default="{ row }">
            <button
              type="button"
              :disabled="isTakingDown"
              @click="takeDownNote(row.id)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              title="下架（改為不公開）"
              :aria-label="`下架《${row.title}》`"
            >
              <el-icon v-if="isTakingDown && takingDownNoteId === row.id" class="is-loading">
                <i-ep-loading />
              </el-icon>
              <el-icon v-else><i-ep-hide /></el-icon>
            </button>
          </template>
        </el-table-column>
      </el-table>

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        title="沒有找到公開筆記"
        description="調整關鍵字後再試一次，或目前全站尚無公開筆記"
      />
    </div>

    <BasePagination
      v-if="total > 0"
      :total="total"
      :page-size="queryParams.per_page ?? 20"
      :current-page="queryParams.page ?? 1"
      theme="indigo"
      @change="changePage"
    />
  </div>
</template>
