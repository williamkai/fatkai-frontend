<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { useAdminNoteReview } from '../composables/useAdminNoteReview'

const {
  isLoading,
  loadError,
  fetchData,
  isLoadingDetail,
  isReviewing,
  reviewingNoteId,
  list,
  total,
  queryParams,
  changePage,
  detail,
  isDetailVisible,
  openDetail,
  closeDetail,
  approveNote,
  rejectNote,
} = useAdminNoteReview()

const handleDetailVisibility = (visible: boolean): void => {
  if (!visible) closeDetail()
}
</script>

<template>
  <div class="space-y-6">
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
        <el-table-column label="申請者" min-width="150">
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

        <el-table-column label="申請時間" width="120">
          <template #default="{ row }">
            <span class="text-xs text-gray-500">{{
              row.created_at ? toTpeCalendarDateYmd(row.created_at) : ''
            }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="160" align="right">
          <template #default="{ row }">
            <div class="flex items-center justify-end gap-1">
              <button
                type="button"
                :disabled="isLoadingDetail"
                @click="openDetail(row.id)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-indigo-500 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                title="查看全文"
                :aria-label="`查看《${row.title}》全文`"
              >
                <el-icon><i-ep-view /></el-icon>
              </button>
              <button
                type="button"
                :disabled="isReviewing"
                @click="approveNote(row.id)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-green-500 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                title="核准公開"
                :aria-label="`核准《${row.title}》公開`"
              >
                <el-icon v-if="isReviewing && reviewingNoteId === row.id" class="is-loading">
                  <i-ep-loading />
                </el-icon>
                <el-icon v-else><i-ep-check /></el-icon>
              </button>
              <button
                type="button"
                :disabled="isReviewing"
                @click="rejectNote(row.id)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                title="駁回申請"
                :aria-label="`駁回《${row.title}》的公開申請`"
              >
                <el-icon><i-ep-close /></el-icon>
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        title="目前沒有待審核的筆記"
        description="所有公開申請都已處理完畢"
      />
    </div>

    <AdminNoteReviewDetailDialog
      :model-value="isDetailVisible"
      :detail="detail"
      :is-reviewing="isReviewing"
      @update:model-value="handleDetailVisibility"
      @approve="approveNote"
      @reject="rejectNote"
    />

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
