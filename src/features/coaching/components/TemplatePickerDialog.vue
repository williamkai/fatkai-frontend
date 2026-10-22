<script setup lang="ts">
import { useTrainingTemplates } from '../composables/useTrainingTemplates'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', templateId: number): void
}>()

const { isLoading, loadError, list, total, queryParams, fetchData, handleSearch, changePage } =
  useTrainingTemplates({ autoFetch: false })

watch(
  () => props.visible,
  (open) => {
    if (!open) return
    queryParams.keyword = ''
    queryParams.page = 1
    void fetchData()
  },
)

const handleSelect = (templateId: number): void => {
  emit('select', templateId)
  emit('update:visible', false)
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="從課表模板庫複製"
    width="90%"
    class="coaching-dialog app-custom-dialog max-w-md"
    append-to-body
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <div class="space-y-3" v-loading="isLoading">
      <el-input
        v-model="queryParams.keyword"
        placeholder="搜尋模板標題"
        clearable
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      />
      <p class="text-xs text-gray-500 dark:text-gray-400">
        複製後內容與模板互相獨立，之後模板的修改不會影響這裡。
      </p>

      <button
        v-for="template in list"
        :key="template.id"
        type="button"
        data-test="template-pick"
        class="flex w-full items-center justify-between gap-3 text-left rounded-2xl border border-gray-200 bg-gray-50 p-4 hover:border-indigo-400 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-500 transition-colors dark:border-zinc-700 dark:bg-zinc-800/50 dark:hover:border-indigo-500 dark:hover:bg-indigo-500/10"
        @click="handleSelect(template.id)"
      >
        <div class="min-w-0">
          <p class="break-words font-bold text-sm text-gray-800 dark:text-zinc-100">
            {{ template.title || '未命名模板' }}
          </p>
          <p class="mt-1 text-xs text-gray-500 dark:text-zinc-400">{{ template.set_count }} 組</p>
        </div>
        <el-icon class="shrink-0 text-indigo-500 dark:text-indigo-400"
          ><i-ep-arrow-right
        /></el-icon>
      </button>
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <p v-else-if="!isLoading && list.length === 0" class="text-center text-sm text-gray-400 py-4">
        課表模板庫是空的
      </p>

      <div v-if="total > (queryParams.per_page ?? 10)" class="flex justify-center">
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
  </el-dialog>
</template>
