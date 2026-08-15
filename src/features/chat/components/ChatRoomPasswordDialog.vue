<script setup lang="ts">
import type { InputInstance } from 'element-plus'

import { CHAT_ROOM_PASSWORD_MIN_LENGTH } from '../constants'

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
const passwordInputRef = ref<InputInstance | null>(null)

watch(
  () => props.modelValue,
  (open) => {
    if (open) password.value = ''
  },
)

// el-dialog 內建 focus-trap 會在開啟時搶先把焦點移到對話框本身，
// 原生 autofocus 屬性會被蓋掉，改監聽 opened（開啟動畫結束後）才手動 focus 才會生效
const focusPasswordInput = (): void => {
  passwordInputRef.value?.focus()
}

const handleConfirm = (): void => {
  if (password.value.length < CHAT_ROOM_PASSWORD_MIN_LENGTH) {
    ElMessage.warning(`密碼至少需要 ${CHAT_ROOM_PASSWORD_MIN_LENGTH} 個字元`)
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
    @opened="focusPasswordInput"
  >
    <div class="space-y-2">
      <p class="text-sm text-gray-500 dark:text-gray-400">這是非公開聊天室，請輸入密碼才能進入。</p>
      <el-input
        ref="passwordInputRef"
        v-model="password"
        type="password"
        show-password
        placeholder="輸入房間密碼"
        @keydown.enter="handleConfirm"
      />
    </div>
  </BaseFormDialog>
</template>
