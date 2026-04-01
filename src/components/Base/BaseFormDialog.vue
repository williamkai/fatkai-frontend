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
    center
    destroy-on-close
    class="base-form-dialog"
    @update:model-value="emit('update:modelValue', $event)"
    @close="emit('close')"
  >
    <div class="dialog-body custom-scrollbar">
      <slot />
    </div>

    <template #footer>
      <div class="grid grid-cols-3 items-center w-full">
        <div class="text-xs text-gray-400 justify-self-start">
          <slot name="footer" />
        </div>

        <div class="flex gap-3 justify-self-center">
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
.dark .base-form-dialog .el-select__wrapper,
.dark .base-form-dialog .el-textarea__inner,
.dark .base-form-dialog .el-input-number__decrease,
.dark .base-form-dialog .el-input-number__increase {
  background-color: #27272a !important;
  box-shadow: 0 0 0 1px #3f3f46 inset !important;
  color: white !important;
}

/* 7. 輸入框文字 */
.dark .base-form-dialog .el-input__inner,
.dark .base-form-dialog .el-select__selected-item {
  color: white !important;
}

/* 8. 輸入框聚焦 */
.dark .base-form-dialog .el-input__wrapper.is-focus,
.dark .base-form-dialog .el-select__wrapper.is-focused {
  box-shadow: 0 0 0 1px #6366f1 inset !important;
}

/* 9. Scrollbar 修正 */
.dialog-body {
  max-height: 70vh;
  overflow-y: auto;
  padding-right: 0.5rem;
}

/* =========================================
   美化 Element Plus Popper (Select 下拉選單、DatePicker 彈出視窗等)
   ========================================= */

/* 1. 統一修改彈出層的背景與邊框 (暗黑模式)
   【關鍵修正】：直接修改 Element Plus 的內部變數，才能讓裡面的日期面板也變色 */
.dark .el-popper {
  --el-bg-color-overlay: #18181b !important; /* zinc-900 背景 */
  --el-border-color-light: #3f3f46 !important; /* 邊框顏色 */
  --el-text-color-primary: #f4f4f5 !important; /* 主要文字 */
  --el-text-color-regular: #d4d4d8 !important; /* 次要文字 */

  background-color: var(--el-bg-color-overlay) !important;
  border: 1px solid var(--el-border-color-light) !important;
}

/* 【關鍵修正】：針對 DatePicker 內部的面板，強制繼承暗黑背景 */
.dark .el-picker-panel {
  background-color: var(--el-bg-color-overlay) !important;
  color: var(--el-text-color-primary) !important;
}

/* 修改彈出視窗的小箭頭顏色 */
.dark .el-popper .el-popper__arrow::before {
  background-color: #18181b !important;
  border: 1px solid #3f3f46 !important;
  border-top-color: transparent !important;
  border-left-color: transparent !important;
}

/* 2. Select 下拉選單項目 */
.dark .el-select-dropdown__item {
  color: #d4d4d8 !important; /* zinc-300 */
}
.dark .el-select-dropdown__item.is-hovering,
.dark .el-select-dropdown__item:hover {
  background-color: #27272a !important; /* zinc-800 */
}
.dark .el-select-dropdown__item.is-selected {
  color: #818cf8 !important; /* indigo-400 */
  font-weight: bold;
}

/* 3. DatePicker 日期選擇器 */
/* 頂部月份標題與星期標題 */
.dark .el-date-picker__header-label,
.dark .el-date-table th {
  color: #a1a1aa !important; /* zinc-400 */
}

/* 底部按鈕區的邊線與背景 */
.dark .el-picker-panel__footer {
  background-color: transparent !important;
  border-top-color: #3f3f46 !important;
}

/* 預設日期文字 */
.dark .el-date-table td .el-date-table-cell__text {
  color: #d4d4d8 !important;
}
.dark .el-date-table td.available:hover {
  color: #818cf8 !important;
}

/* 今天的日期 */
.dark .el-date-table td.today .el-date-table-cell__text {
  color: #818cf8 !important;
  font-weight: bold;
}

/* 選中的日期狀態 */
.dark .el-date-table td.current:not(.disabled) .el-date-table-cell__text {
  background-color: #6366f1 !important; /* indigo-500 */
  color: white !important;
}

/* 跨月日期 (變暗) */
.dark .el-date-table td.next-month .el-date-table-cell__text,
.dark .el-date-table td.prev-month .el-date-table-cell__text {
  color: #52525b !important; /* zinc-600 */
}
</style>
