<script setup lang="ts">
import type { EditableContent } from '../types'
import { countSets } from '../utils/trainingContent'

defineProps<{
  visible: boolean
  isEditing: boolean
  isLoading: boolean
  isSaving: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'save'): void
}>()

const content = defineModel<EditableContent>('content', { required: true })
</script>

<template>
  <el-drawer
    :model-value="visible"
    :title="isEditing ? '編輯模板' : '新增模板'"
    direction="rtl"
    size="100%"
    append-to-body
    class="coaching-drawer w-full! sm:w-150!"
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <div v-loading="isLoading" class="space-y-5">
      <p class="text-sm leading-relaxed text-gray-500 dark:text-zinc-400">
        將常用訓練存成模板，之後可直接複製到學員的每週課表或指定日期安排。
      </p>
      <TrainingContentEditor v-model="content" />
    </div>
    <template #footer>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span class="text-xs text-gray-500 dark:text-zinc-400">
          {{ content.exercises.length }} 個動作 · {{ countSets(content) }} 組
        </span>
        <div class="flex items-center gap-2">
          <el-button round @click="emit('update:visible', false)">取消</el-button>
          <el-button
            type="primary"
            round
            data-test="template-save"
            :loading="isSaving"
            @click="emit('save')"
          >
            {{ isEditing ? '儲存變更' : '建立模板' }}
          </el-button>
        </div>
      </div>
    </template>
  </el-drawer>
</template>

<style src="../styles/coaching.css"></style>
