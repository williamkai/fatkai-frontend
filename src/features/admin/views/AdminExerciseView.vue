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
  loadError,
  fetchData,
  isUploading,
  isSyncing,
  exerciseList,
  totalItems,
  queryParams,
  handleSearch,
  changePage,
  uploadImage,
  syncImages,
  bulkSyncImages,
} = useAdminExercise()

const fileInputRef = ref<HTMLInputElement | null>(null)
const currentUploadId = ref<number | null>(null)
const currentSyncId = ref<number | null>(null)

const headerSummary = computed(() => {
  const count = totalItems.value

  if (queryParams.is_public === true) {
    return `共 ${count} 筆公開動作`
  }

  if (queryParams.is_public === false) {
    return `共 ${count} 筆私人動作`
  }

  return `共 ${count} 筆動作資料`
})

const triggerUpload = (id: number): void => {
  if (isUploading.value || isSyncing.value) return

  currentUploadId.value = id
  fileInputRef.value?.click()
}

const onFileChange = async (event: Event): Promise<void> => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  const uploadId = currentUploadId.value

  if (!file || uploadId === null) {
    target.value = ''
    currentUploadId.value = null
    return
  }

  try {
    await uploadImage(uploadId, file)
  } finally {
    target.value = ''
    currentUploadId.value = null
  }
}

const handleSyncImages = async (id: number): Promise<void> => {
  if (isUploading.value || isSyncing.value) return

  currentSyncId.value = id

  try {
    await syncImages(id)
  } finally {
    currentSyncId.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="動作庫管理"
      subtitle="管理系統訓練動作、代表圖片與私人 Fork 同步"
      icon="🏋️‍♂️"
      theme="orange"
      layout="center"
    />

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

    <div class="space-y-1">
      <span class="text-sm font-medium text-gray-700 dark:text-zinc-300">
        {{ headerSummary }}
      </span>

      <p class="text-xs text-gray-500 dark:text-zinc-400">
        公開項目可上傳代表圖片，並同步到尚未設定圖片的私人 Fork。
      </p>

      <el-button
        type="warning"
        size="small"
        :disabled="isUploading || isSyncing"
        :loading="isSyncing && currentSyncId === null"
        @click="bulkSyncImages('動作')"
      >
        批量同步全部公開動作圖片
      </el-button>
    </div>

    <div
      class="relative min-h-100 overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading
        :active="isLoading || isUploading || isSyncing"
        :text="
          isUploading ? '上傳動作圖片中...' : isSyncing ? '同步動作圖片中...' : '載入資料中...'
        "
        theme="orange"
      />

      <el-table
        v-if="!isLoading || exerciseList.length > 0"
        :data="exerciseList"
        row-key="id"
        style="width: 100%"
        class="custom-table"
        :header-cell-style="{
          background: 'transparent',
          color: '#9CA3AF',
          fontWeight: 'bold',
        }"
      >
        <el-table-column label="ID" prop="id" width="70" />

        <el-table-column label="圖片" width="90" align="center">
          <template #default="{ row }">
            <div class="flex items-center justify-center">
              <el-image
                v-if="row.image_url"
                :src="resolveApiUrl(row.image_url)"
                :preview-src-list="[resolveApiUrl(row.image_url)]"
                :alt="`${row.name} 的代表圖片`"
                preview-teleported
                fit="cover"
                class="h-11 w-11 rounded-xl border border-gray-100 shadow-sm dark:border-zinc-800"
              />

              <div
                v-else
                class="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-lg text-gray-400 dark:bg-zinc-800"
                aria-hidden="true"
              >
                🏋️‍♂️
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="動作資訊" min-width="280">
          <template #default="{ row }">
            <div class="space-y-2 py-1">
              <p class="font-bold text-gray-900 dark:text-white">
                {{ row.name }}
              </p>

              <div class="flex flex-wrap items-center gap-1.5">
                <span
                  v-if="row.part"
                  class="rounded-md bg-orange-50 px-2 py-0.5 text-xs font-bold text-orange-600 dark:bg-orange-950/30 dark:text-orange-400"
                >
                  {{ row.part }}
                </span>

                <span
                  class="rounded-md bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-zinc-800 dark:text-zinc-400"
                >
                  {{ row.exercise_type || '自由重量' }}
                </span>

                <el-tag
                  :type="row.is_public ? 'success' : 'info'"
                  size="small"
                  effect="light"
                  round
                >
                  {{ row.is_public ? '系統公開' : '私人庫' }}
                </el-tag>
              </div>

              <p class="text-xs text-gray-500 dark:text-zinc-400">
                建立者：{{ row.creator_id ?? '系統' }}
              </p>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="描述" min-width="260">
          <template #default="{ row }">
            <p
              class="line-clamp-3 text-xs leading-relaxed text-gray-500 dark:text-zinc-400"
              :title="row.description || '暫無描述'"
            >
              {{ row.description || '暫無描述' }}
            </p>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="128" align="right">
          <template #default="{ row }">
            <div v-if="row.is_public" class="flex items-center justify-end gap-2">
              <el-tooltip content="上傳代表圖片" placement="top">
                <el-button
                  type="primary"
                  size="small"
                  circle
                  :icon="'i-ep-upload'"
                  :aria-label="`上傳動作 ${row.name} 的代表圖片`"
                  class="min-h-11! min-w-11! p-0!"
                  :disabled="isUploading || isSyncing"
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
                  :aria-label="`同步動作 ${row.name} 的圖片至空白 Fork`"
                  class="min-h-11! min-w-11! p-0!"
                  :disabled="!row.image_url || isUploading || isSyncing"
                  :loading="isSyncing && currentSyncId === row.id"
                  @click="handleSyncImages(row.id)"
                />
              </el-tooltip>
            </div>

            <span v-else class="text-xs italic text-gray-400"> 無操作 </span>
          </template>
        </el-table-column>
      </el-table>

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && exerciseList.length === 0"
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
