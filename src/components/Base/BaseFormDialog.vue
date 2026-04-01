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
    class="app-custom-dialog app-custom-form"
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
