<script setup lang="ts">
import type { SystemModuleItem } from '../types'

const props = defineProps<{
  modelValue: boolean
  modules: SystemModuleItem[]
  userCount: number
  isSubmitting: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', moduleCode: string): void
}>()

const selectedModuleCode = ref('')

const handleSubmit = (): void => {
  if (!selectedModuleCode.value) {
    ElMessage.warning('請選擇要開通的模組')
    return
  }
  emit('submit', selectedModuleCode.value)
}
</script>

<template>
  <BaseFormDialog
    :model-value="props.modelValue"
    title="批量授權模組"
    :loading="isSubmitting"
    width="420px"
    confirm-text="開通"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form label-position="top" class="pt-2">
      <el-form-item label="選擇模組">
        <el-select v-model="selectedModuleCode" class="w-full" placeholder="請選擇模組">
          <el-option v-for="mod in modules" :key="mod.id" :label="mod.name" :value="mod.code" />
        </el-select>
      </el-form-item>
    </el-form>
    <p class="text-xs text-gray-400">將開通給已選取的 {{ userCount }} 位使用者。</p>
  </BaseFormDialog>
</template>
