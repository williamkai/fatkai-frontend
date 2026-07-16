<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import { useAdminFood } from '../composables/useAdminFood'
import type { AdminFoodSortBy } from '../types'

const foodSortOptions: { label: string; value: AdminFoodSortBy }[] = [
  { label: '最近更新', value: 'updated_at' },
  { label: '建立時間', value: 'created_at' },
  { label: '名稱', value: 'name' },
  { label: '熱量', value: 'calories' },
  { label: '蛋白質', value: 'protein' },
]

const {
  isLoading,
  isUploading,
  isSyncing,
  foodList,
  totalItems,
  queryParams,
  handleSearch,
  changePage,
  uploadImage,
  syncImages,
} = useAdminFood()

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
      title="食物庫管理 (Admin)"
      subtitle="管理系統食物資料、上傳食物代表圖片並同步至私人 Fork"
      icon="🍎"
      theme="indigo"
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
      :sort-options="foodSortOptions"
      placeholder="搜尋食物名稱與品牌..."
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
      <BaseLoading :active="isLoading || isUploading" text="資料處理中..." theme="indigo" />

      <el-table
        v-if="!isLoading || foodList.length > 0"
        :data="foodList"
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
                🍎
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="食物名稱" min-width="180">
          <template #default="{ row }">
            <div class="flex flex-col">
              <span class="font-bold text-gray-900 dark:text-white">{{ row.name }}</span>
              <span v-if="row.brand" class="text-xs text-gray-400">品牌: {{ row.brand }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="屬性" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.is_public ? 'success' : 'info'" size="small" effect="light" round>
              {{ row.is_public ? '系統公開' : '私人庫' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="每份含量" width="120">
          <template #default="{ row }">
            <span class="text-xs text-gray-600 dark:text-zinc-400">
              {{ row.serving_amount }} {{ row.serving_unit }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="熱量 (kcal)" prop="calories" width="100" align="right" />

        <el-table-column label="三大營養素" min-width="180">
          <template #default="{ row }">
            <div class="flex items-center gap-2 text-xs text-gray-500 dark:text-zinc-400">
              <span class="flex items-center gap-0.5">
                <span class="w-1.5 h-1.5 rounded-full bg-red-400"></span>
                P: {{ row.protein }}g
              </span>
              <span class="flex items-center gap-0.5">
                <span class="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
                C: {{ row.carbohydrates }}g
              </span>
              <span class="flex items-center gap-0.5">
                <span class="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
                F: {{ row.fat }}g
              </span>
            </div>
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
        v-if="!isLoading && foodList.length === 0"
        title="沒有任何食物"
        description="目前沒有符合篩選條件的食物資料"
      />
    </div>

    <BasePagination
      v-if="totalItems > 0"
      :total="totalItems"
      :page-size="queryParams.per_page ?? 10"
      :current-page="queryParams.page ?? 1"
      theme="indigo"
      @change="changePage"
    />
  </div>
</template>
