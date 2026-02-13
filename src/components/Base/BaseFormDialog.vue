<script setup lang="ts">
const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
  (e: 'close'): void
}>()

withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    loading?: boolean
    confirmText?: string
    cancelText?: string
    width?: string | number
  }>(),
  {
    loading: false,
    confirmText: '確認',
    cancelText: '取消',
    width: '500px',
  },
)

const handleClose = () => {
  emit('update:modelValue', false)
  emit('cancel')
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    :width="width"
    align-center
    destroy-on-close
    class="base-form-dialog"
    @update:model-value="emit('update:modelValue', $event)"
    @close="emit('close')"
  >
    <div class="dialog-body custom-scrollbar">
      <slot />
    </div>

    <template #footer>
      <div class="flex justify-between items-center w-full">
        <div class="text-xs text-gray-400">
          <slot name="footer-left" />
        </div>

        <div class="flex gap-3">
          <el-button @click="handleClose" :disabled="loading">
            {{ cancelText }}
          </el-button>
          <el-button type="primary" :loading="loading" @click="emit('confirm')">
            {{ confirmText }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style>
/* 這裡放原本在各個檔案底下的 CSS
  將 .custom-food-dialog 改名為 .base-form-dialog 統一管理
*/

/* 1. 外框基礎設定 */
.base-form-dialog {
  border-radius: 1rem !important;
  overflow: hidden;
  max-width: 95vw !important; /* 手機版防爆 */
  background-color: white !important;
}

/* 2. 暗黑模式背景與邊框 */
.dark .base-form-dialog {
  background-color: #18181b !important; /* zinc-900 */
  border: 1px solid #3f3f46; /* zinc-700 */
}

/* 3. 標題樣式 */
.base-form-dialog .el-dialog__title {
  font-size: 1.25rem;
  font-weight: 900;
  color: #111827;
}
.dark .base-form-dialog .el-dialog__title {
  color: #f3f4f6;
}

/* 4. 關閉按鈕樣式 */
.base-form-dialog .el-dialog__headerbtn .el-dialog__close {
  color: #9ca3af;
  transition: color 0.2s;
}
.base-form-dialog .el-dialog__headerbtn .el-dialog__close:hover {
  color: #6366f1; /* indigo-500 */
}

/* 5. 表單 Label */
.dark .base-form-dialog .el-form-item__label {
  color: #e4e4e7 !important;
}

/* 6. 輸入框 (Input/Textarea/Number) 背景 */
.dark .base-form-dialog .el-input__wrapper,
.dark .base-form-dialog .el-textarea__inner,
.dark .base-form-dialog .el-input-number__decrease,
.dark .base-form-dialog .el-input-number__increase {
  background-color: #27272a !important; /* zinc-800 */
  box-shadow: 0 0 0 1px #3f3f46 inset !important;
  color: white !important;
}

/* 7. 輸入框文字 */
.dark .base-form-dialog .el-input__inner {
  color: white !important;
}

/* 8. 輸入框聚焦 */
.dark .base-form-dialog .el-input__wrapper.is-focus {
  box-shadow: 0 0 0 1px #6366f1 inset !important;
}

/* 9. Scrollbar 修正 */
.dialog-body {
  max-height: 70vh;
  overflow-y: auto;
  padding-right: 0.5rem;
}
</style>
