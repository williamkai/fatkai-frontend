<script setup lang="ts">
import type { EditableContent } from '../types'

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
    class="w-full! md:w-125!"
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <div v-loading="isLoading" class="space-y-4 pb-20">
      <TrainingContentEditor v-model="content" />
    </div>
    <template #footer>
      <el-button round @click="emit('update:visible', false)">取消</el-button>
      <el-button
        type="primary"
        round
        data-test="template-save"
        :loading="isSaving"
        @click="emit('save')"
      >
        儲存
      </el-button>
    </template>
  </el-drawer>
</template>
