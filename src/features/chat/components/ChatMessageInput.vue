<script setup lang="ts">
import { CHAT_MESSAGE_CONTENT_MAX_LENGTH } from '../constants'

withDefaults(
  defineProps<{
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{
  (e: 'send', content: string): void
}>()

const content = ref('')

const handleSend = (): void => {
  const trimmed = content.value.trim()
  if (!trimmed) return
  emit('send', trimmed)
  content.value = ''
}
</script>

<template>
  <div class="flex items-end gap-2">
    <el-input
      v-model="content"
      type="textarea"
      :rows="2"
      :maxlength="CHAT_MESSAGE_CONTENT_MAX_LENGTH"
      placeholder="輸入訊息...（Enter 送出，Shift+Enter 換行）"
      :disabled="disabled"
      show-word-limit
      @keydown.enter.exact.prevent="handleSend"
    />
    <el-button type="primary" :disabled="disabled" @click="handleSend">送出</el-button>
  </div>
</template>
