<script setup lang="ts">
import type { ImageTransformStyleAdminRead } from '../types'

/** 圖片轉換風格列表（含停用）；新增／編輯／刪除／啟停只 emit，由 view 交給 composable */
defineProps<{
  styles: ImageTransformStyleAdminRead[]
  isLoading: boolean
  togglingId: number | null
}>()

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'edit', style: ImageTransformStyleAdminRead): void
  (e: 'delete', style: ImageTransformStyleAdminRead): void
  (e: 'toggle-active', style: ImageTransformStyleAdminRead, isActive: boolean): void
}>()

function onToggle(style: ImageTransformStyleAdminRead, value: string | number | boolean): void {
  emit('toggle-active', style, value === true)
}
</script>

<template>
  <BaseCard :hoverable="false" class="relative min-h-60 space-y-4">
    <BaseLoading :active="isLoading" theme="indigo" />

    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        使用者只看得到啟用中的風格，依排序值由小到大排列；刪除為軟刪除，不影響既有轉換紀錄。
      </p>
      <el-button type="primary" @click="emit('create')">
        <el-icon class="mr-1"><i-ep-plus /></el-icon>
        新增風格
      </el-button>
    </div>

    <el-table :data="styles" style="width: 100%" empty-text="尚未建立任何風格">
      <el-table-column label="代碼" prop="code" min-width="130">
        <template #default="{ row }">
          <span class="font-mono text-xs font-bold px-2 py-1 rounded app-border app-text-muted">
            {{ row.code }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="名稱" prop="name" min-width="140">
        <template #default="{ row }">
          <p class="font-bold">{{ row.name }}</p>
          <p v-if="row.description" class="text-xs text-gray-400 truncate">
            {{ row.description }}
          </p>
        </template>
      </el-table-column>

      <el-table-column label="主模型" min-width="180">
        <template #default="{ row }">
          <span class="font-mono text-xs break-all">{{ row.params.base_model }}</span>
        </template>
      </el-table-column>

      <el-table-column label="排序" prop="sort_order" width="70" :align="'center'" />

      <el-table-column label="啟用" width="80" :align="'center'">
        <template #default="{ row }">
          <el-switch
            :model-value="row.is_active"
            :loading="togglingId === row.id"
            :disabled="togglingId !== null && togglingId !== row.id"
            :aria-label="`${row.is_active ? '停用' : '啟用'}風格 ${row.name}`"
            @change="onToggle(row, $event)"
          />
        </template>
      </el-table-column>

      <el-table-column label="操作" width="100" :align="'right'">
        <template #default="{ row }">
          <div class="flex items-center justify-end gap-1">
            <button
              type="button"
              class="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 transition-colors"
              :aria-label="`編輯風格 ${row.name}`"
              @click="emit('edit', row)"
            >
              <el-icon><i-ep-edit /></el-icon>
            </button>
            <button
              type="button"
              class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
              :aria-label="`刪除風格 ${row.name}`"
              @click="emit('delete', row)"
            >
              <el-icon><i-ep-delete /></el-icon>
            </button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </BaseCard>
</template>
