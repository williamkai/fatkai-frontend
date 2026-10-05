<script setup lang="ts">
import { useTrainingTemplates } from '../composables/useTrainingTemplates'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', templateId: number): void
}>()

const { isLoading, list, total, queryParams, fetchData, handleSearch, changePage } =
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
    title="從模板庫複製"
    width="90%"
    class="max-w-md"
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
        class="w-full text-left rounded-xl border border-gray-100 dark:border-zinc-800 p-3 hover:border-orange-500 transition-colors"
        @click="handleSelect(template.id)"
      >
        <p class="font-bold text-sm dark:text-white">{{ template.title || '未命名模板' }}</p>
        <p class="text-xs text-gray-400">{{ template.set_count }} 組</p>
      </button>
      <p v-if="!isLoading && list.length === 0" class="text-center text-sm text-gray-400 py-4">
        模板庫是空的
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
