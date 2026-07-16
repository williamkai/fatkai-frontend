<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import { useAdminExercise } from '../composables/useAdminExercise'
import type { AdminExerciseSortBy } from '../types'

const exerciseSortOptions: { label: string; value: AdminExerciseSortBy }[] = [
  { label: '最近更新', value: 'updated_at' },
  { label: '建立時間', value: 'created_at' },
  { label: '名稱', value: 'name' },
  { label: '部位', value: 'part' },
  { label: '動作類型', value: 'exercise_type' },
]

const {
  isLoading,
  isUploading,
  isSyncing,
  exerciseList,
  totalItems,
  queryParams,
  handleSearch,
  changePage,
  uploadImage,
  syncImages,
} = useAdminExercise()

const fileInputRef = ref<HTMLInputElement | null>(null)
const currentUploadId = ref<number | null>(null)

const triggerUpload = (id: number): void => {
  currentUploadId.value = id
  fileInputRef.value?.click()
}

const onFileChange = async (event: Event): Promise<void> => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file || currentUploadId.value === null) return

  try {
    await uploadImage(currentUploadId.value, file)
  } finally {
    target.value = ''
    currentUploadId.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="動作庫管理 (Admin)"
      subtitle="管理系統訓練動作、上傳動作代表圖片並同步至私人 Fork"
      icon="🏋️‍♂️"
      theme="orange"
      layout="center"
    />

    <!-- 隱藏的檔案上傳 input -->
    <input ref="fileInputRef" type="file" accept="image/*" class="hidden" @change="onFileChange" />

    <AdminCatalogListToolbar
      :keyword="queryParams.keyword ?? ''"
      :is-public="queryParams.is_public ?? null"
      :creator-id="queryParams.creator_id ?? null"
      :sort-by="queryParams.sort_by ?? 'updated_at'"
      :order="queryParams.order ?? 'desc'"
      :sort-options="exerciseSortOptions"
      placeholder="搜尋動作名稱、部位與類型..."
      @update:keyword="queryParams.keyword = $event"
      @update:is-public="queryParams.is_public = $event"
      @update:creator-id="queryParams.creator_id = $event"
      @update:sort-by="queryParams.sort_by = $event"
      @update:order="queryParams.order = $event"
      @search="handleSearch"
    />

    <div
      class="relative min-h-100 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4"
    >
      <BaseLoading :active="isLoading || isUploading" text="資料處理中..." theme="orange" />

      <el-table
        v-if="!isLoading || exerciseList.length > 0"
        :data="exerciseList"
        style="width: 100%"
        class="custom-table"
        :header-cell-style="{ background: 'transparent', color: '#9CA3AF', fontWeight: 'bold' }"
      >
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="建立者 ID" width="100" align="center">
          <template #default="{ row }">
            <span class="text-xs text-gray-500">{{ row.creator_id ?? '系統' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="圖片" width="90" align="center">
          <template #default="{ row }">
            <div class="flex items-center justify-center">
              <el-image
                v-if="row.image_url"
                :src="resolveApiUrl(row.image_url)"
                :preview-src-list="[resolveApiUrl(row.image_url)]"
                preview-teleported
                fit="cover"
                class="w-10 h-10 rounded-lg shadow-sm border border-gray-100 dark:border-zinc-800"
              />
              <div
                v-else
                class="w-10 h-10 rounded-lg bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-lg text-gray-400"
              >
                🏋️‍♂️
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="動作名稱" min-width="180">
          <template #default="{ row }">
            <span class="font-bold text-gray-900 dark:text-white">{{ row.name }}</span>
          </template>
        </el-table-column>

        <el-table-column label="部位" width="100" align="center">
          <template #default="{ row }">
            <span
              v-if="row.part"
              class="px-2 py-0.5 rounded-md text-xs font-bold bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400"
            >
              {{ row.part }}
            </span>
            <span v-else class="text-xs text-gray-400">-</span>
          </template>
        </el-table-column>

        <el-table-column label="類型" width="120" align="center">
          <template #default="{ row }">
            <span class="text-xs text-gray-600 dark:text-zinc-400">
              {{ row.exercise_type || '自由重量' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="狀態" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_public ? 'success' : 'info'" size="small" effect="light" round>
              {{ row.is_public ? '系統公開' : '私人庫' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="描述" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-xs text-gray-500 dark:text-zinc-400">
              {{ row.description || '暫無描述' }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="160" align="right" fixed="right">
          <template #default="{ row }">
            <div v-if="row.is_public" class="flex items-center justify-end gap-2">
              <el-tooltip content="上傳代表圖片" placement="top">
                <el-button
                  type="primary"
                  size="small"
                  circle
                  :icon="'i-ep-upload'"
                  :loading="isUploading && currentUploadId === row.id"
                  @click="triggerUpload(row.id)"
                />
              </el-tooltip>

              <el-tooltip content="同步圖片至空白 Fork" placement="top">
                <el-button
                  type="warning"
                  size="small"
                  circle
                  :icon="'i-ep-refresh'"
                  :disabled="!row.image_url"
                  :loading="isSyncing"
                  @click="syncImages(row.id)"
                />
              </el-tooltip>
            </div>
            <span v-else class="text-xs text-gray-400 italic">私人項目無操作</span>
          </template>
        </el-table-column>
      </el-table>

      <BaseEmptyState
        v-if="!isLoading && exerciseList.length === 0"
        title="沒有任何動作"
        description="目前沒有符合篩選條件的動作資料"
      />
    </div>

    <BasePagination
      v-if="totalItems > 0"
      :total="totalItems"
      :page-size="queryParams.per_page ?? 10"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />
  </div>
</template>
