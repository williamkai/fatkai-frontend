<script setup lang="ts">
import type { TemplateSummary } from '../types'
import { useTemplateForm } from '../composables/useTemplateForm'
import { useTrainingTemplates } from '../composables/useTrainingTemplates'

const router = useRouter()

const { isLoading, list, total, queryParams, fetchData, handleSearch, changePage, deleteTemplate } =
  useTrainingTemplates()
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

const goBack = (): void => {
  void router.push('/coaching')
}
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="訓練模板庫"
      subtitle="TEMPLATES"
      icon="/images/workout-log/WorkoutLog.png"
      theme="orange"
      layout="center"
    />

    <div class="flex items-center justify-between gap-2">
      <el-button size="small" round data-test="templates-back" @click="goBack">
        <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>返回
      </el-button>
      <el-button type="primary" round size="small" data-test="template-create" @click="openCreate">
        新增模板
      </el-button>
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

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
        title="還沒有模板"
        description="模板只有你看得到，可以重複複製到不同學員的週期計畫或特別安排"
      />

      <div v-else class="space-y-3">
        <BaseCard v-for="template in list" :key="template.id" data-test="template-card">
          <div class="flex items-center justify-between gap-3">
            <button type="button" class="min-w-0 text-left" @click="openEdit(template)">
              <p class="font-bold truncate dark:text-white">{{ template.title || '未命名模板' }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ template.set_count }} 組</p>
            </button>
            <el-button
              size="small"
              round
              type="danger"
              plain
              data-test="template-delete"
              @click="deleteTemplate(template)"
            >
              刪除
            </el-button>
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
