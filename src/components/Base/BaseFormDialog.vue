<script setup lang="ts">
const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
  (e: 'close'): void
  (e: 'opened'): void
}>()

withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    loading?: boolean
    confirmText?: string
    cancelText?: string
    width?: string | number
    closeOnClickModal?: boolean
    closeOnPressEscape?: boolean
  }>(),
  {
    loading: false,
    confirmText: '確認',
    cancelText: '取消',
    width: '500px',
    closeOnClickModal: false,
    closeOnPressEscape: false,
  },
)

const handleClose = (): void => {
  emit('cancel')
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    :width="width"
    :close-on-click-modal="closeOnClickModal"
    :close-on-press-escape="closeOnPressEscape"
    align-center
    center
    destroy-on-close
    class="app-custom-dialog app-custom-form"
    @update:model-value="emit('update:modelValue', $event)"
    @close="emit('close')"
    @opened="emit('opened')"
  >
    <template #header="{ titleId, titleClass }">
      <div class="grid grid-cols-[48px_1fr_48px] items-center w-full">
        <div aria-hidden="true" />
        <span :id="titleId" :class="[titleClass, 'text-center truncate']">
          {{ title }}
        </span>
        <div aria-hidden="true" />
      </div>
    </template>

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
