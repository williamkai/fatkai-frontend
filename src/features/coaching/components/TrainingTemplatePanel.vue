<script setup lang="ts">
import type { TemplateSummary } from '../types'
import { useTemplateForm } from '../composables/useTemplateForm'
import { useTrainingTemplates } from '../composables/useTrainingTemplates'

const {
  isLoading,
  loadError,
  list,
  total,
  queryParams,
  fetchData,
  handleSearch,
  changePage,
  deleteTemplate,
} = useTrainingTemplates()
const { content, editingId, isLoadingDetail, isSaving, startCreate, startEdit, save } =
  useTemplateForm()

const drawerVisible = ref(false)

const openCreate = (): void => {
  startCreate()
  drawerVisible.value = true
}

const openEdit = async (template: TemplateSummary): Promise<void> => {
  drawerVisible.value = true
  if (!(await startEdit(template.id))) drawerVisible.value = false
}

const handleSave = async (): Promise<void> => {
  if (!(await save())) return
  drawerVisible.value = false
  await fetchData()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between gap-3">
      <h3 class="font-bold text-gray-800 dark:text-white">課表模板庫</h3>
      <div class="flex shrink-0 items-center gap-2">
        <el-button
          circle
          size="small"
          :disabled="isLoading"
          aria-label="重新整理訓練模板"
          title="重新整理"
          @click="fetchData"
        >
          <el-icon :class="{ 'animate-spin': isLoading }"><i-ep-refresh /></el-icon>
        </el-button>
        <el-button
          type="primary"
          round
          size="small"
          data-test="template-create"
          @click="openCreate"
        >
          <el-icon class="mr-1"><i-ep-plus /></el-icon>新增模板
        </el-button>
      </div>
    </div>

    <el-input
      v-model="queryParams.keyword"
      placeholder="搜尋模板標題"
      clearable
      @keyup.enter="handleSearch"
      @clear="handleSearch"
    />

    <div class="relative min-h-40">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        title="還沒有模板"
        description="模板只有你看得到，可以重複複製到不同學員的每週課表或指定日期安排"
      />

      <div v-else class="space-y-3">
        <BaseCard
          v-for="template in list"
          :key="template.id"
          data-test="template-card"
          class="coaching-action-card group"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0 flex-1 text-left">
              <p class="font-bold truncate dark:text-white">{{ template.title || '未命名模板' }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ template.set_count }} 組</p>
            </div>
            <BaseCardActions
              class="coaching-card-actions shrink-0"
              data-test="template-actions"
              @edit="openEdit(template)"
              @delete="deleteTemplate(template)"
            />
          </div>
        </BaseCard>
      </div>

      <div v-if="total > (queryParams.per_page ?? 10)" class="flex justify-center pt-6">
        <el-pagination
          layout="prev, pager, next"
          small
          background
          :total="total"
          :page-size="queryParams.per_page"
          :current-page="queryParams.page"
          @current-change="changePage"
        />
      </div>
    </div>

    <TemplateEditDrawer
      v-model:visible="drawerVisible"
      v-model:content="content"
      :is-editing="editingId !== null"
      :is-loading="isLoadingDetail"
      :is-saving="isSaving"
      @save="handleSave"
    />
  </div>
</template>
