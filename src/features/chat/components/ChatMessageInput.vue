<script setup lang="ts">
import { CHAT_MESSAGE_CONTENT_MAX_LENGTH } from '../constants'

const props = withDefaults(
  defineProps<{
    mode?: 'create' | 'edit'
    initialContent?: string
    disabled?: boolean
  }>(),
  { mode: 'create', initialContent: '', disabled: false },
)

const emit = defineEmits<{
  (e: 'send', content: string): void
  (e: 'cancel'): void
}>()

const content = ref(props.initialContent)

const placeholder = computed((): string =>
  props.mode === 'edit' ? '修改訊息內容...' : '輸入訊息...（Enter 送出，Shift+Enter 換行）',
)
const submitLabel = computed((): string => (props.mode === 'edit' ? '儲存' : '送出'))

const handleSend = (): void => {
  const trimmed = content.value.trim()
  if (!trimmed) return
  emit('send', trimmed)
  if (props.mode === 'create') content.value = ''
}
</script>

<template>
  <div class="flex items-end gap-2">
    <el-input
      v-model="content"
      type="textarea"
      :rows="2"
      :maxlength="CHAT_MESSAGE_CONTENT_MAX_LENGTH"
      :placeholder="placeholder"
      :disabled="disabled"
      show-word-limit
      @keydown.enter.exact.prevent="handleSend"
    />
    <el-button v-if="mode === 'edit'" :disabled="disabled" @click="emit('cancel')">取消</el-button>
    <el-button type="primary" :disabled="disabled" @click="handleSend">{{ submitLabel }}</el-button>
  </div>
</template>
