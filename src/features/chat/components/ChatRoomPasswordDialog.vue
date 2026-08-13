<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: boolean
    isSubmitting?: boolean
  }>(),
  { isSubmitting: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', password: string): void
}>()

const password = ref('')

watch(
  () => props.modelValue,
  (open) => {
    if (open) password.value = ''
  },
)

const handleConfirm = (): void => {
  if (!password.value) {
    ElMessage.warning('請輸入密碼')
    return
  }
  emit('submit', password.value)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="輸入聊天室密碼"
    confirm-text="進入"
    width="360px"
    :loading="isSubmitting"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
  >
    <div class="space-y-2">
      <p class="text-sm text-gray-500 dark:text-gray-400">這是非公開聊天室，請輸入密碼才能進入。</p>
      <el-input
        v-model="password"
        type="password"
        show-password
        placeholder="輸入房間密碼"
        @keydown.enter="handleConfirm"
      />
    </div>
  </BaseFormDialog>
</template>
