<script setup lang="ts">
import type { GenerationParams, ImageTransformModelFile } from '../types'

/** 試跑表單：選圖＋完整 GenerationParams；檔案驗證與送出由 useAdminImageTransformTrial 處理 */
defineProps<{
  selectedFile: File | null
  params: GenerationParams
  checkpoints: ImageTransformModelFile[]
  loras: ImageTransformModelFile[]
  isSubmitting: boolean
}>()

const emit = defineEmits<{
  (e: 'select', file: File): void
  (e: 'clear'): void
  (e: 'update:params', val: GenerationParams): void
  (e: 'submit'): void
}>()

function onFileModelUpdate(file: File | null): void {
  if (!file) emit('clear')
}
</script>

<template>
  <BaseCard :hoverable="false" class="space-y-4">
    <p class="text-xs text-gray-500 dark:text-gray-400">
      試跑會建立一筆屬於你自己的轉換紀錄（標示為試跑），同樣受同時處理中 3 筆的上限限制。
    </p>

    <el-form label-position="top" @submit.prevent>
      <el-form-item label="原圖">
        <BaseImagePickField
          :model-value="selectedFile"
          :disabled="isSubmitting"
          @select="emit('select', $event)"
          @update:model-value="onFileModelUpdate"
        />
      </el-form-item>

      <AdminGenerationParamsForm
        :model-value="params"
        :checkpoints="checkpoints"
        :loras="loras"
        :disabled="isSubmitting"
        @update:model-value="emit('update:params', $event)"
      />
    </el-form>

    <el-button
      type="primary"
      class="w-full"
      :loading="isSubmitting"
      :disabled="!selectedFile"
      @click="emit('submit')"
    >
      開始試跑
    </el-button>
  </BaseCard>
</template>
