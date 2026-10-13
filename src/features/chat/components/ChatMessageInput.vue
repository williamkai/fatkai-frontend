<script setup lang="ts">
import { CHAT_MESSAGE_CONTENT_MAX_LENGTH } from '../constants'

const props = withDefaults(
  defineProps<{
    mode?: 'create' | 'edit'
    initialContent?: string
    disabled?: boolean
    /**
     * 送出動作：回傳（或 resolve）true 才算送出成功——create 模式此時清空輸入；回傳 false 保留內容，
     * 讓送不出去（尚未連線、編輯被拒絕）時使用者打的字不會消失（S36）。比照 CommentForm 的 onSubmit。
     */
    onSubmit: (content: string) => boolean | Promise<boolean>
  }>(),
  { mode: 'create', initialContent: '', disabled: false },
)

const emit = defineEmits<{
  (e: 'cancel'): void
}>()

const content = ref(props.initialContent)
const isPending = ref(false)

const placeholder = computed((): string =>
  props.mode === 'edit' ? '修改訊息內容...' : '輸入訊息...（Enter 送出，Shift+Enter 換行）',
)
const submitLabel = computed((): string => (props.mode === 'edit' ? '儲存' : '送出'))

const handleSend = async (): Promise<void> => {
  const trimmed = content.value.trim()
  if (!trimmed || isPending.value) return
  isPending.value = true
  try {
    const ok = await props.onSubmit(trimmed)
    if (ok && props.mode === 'create') content.value = ''
  } finally {
    isPending.value = false
  }
}

/** 送出後才被拒絕（發言太快、逾時、連線中斷）時，把內容放回輸入框；若使用者已經在打新的內容，接在後面不覆蓋 */
const restore = (restored: string): void => {
  content.value = content.value.trim() ? `${restored}\n${content.value}` : restored
}

defineExpose({ restore })
</script>

<template>
  <div class="flex items-end gap-2">
    <el-input
      v-model="content"
      type="textarea"
      :rows="2"
      :maxlength="CHAT_MESSAGE_CONTENT_MAX_LENGTH"
      :placeholder="placeholder"
      :disabled="disabled || isPending"
      show-word-limit
      @keydown.enter.exact.prevent="handleSend"
    />
    <el-button v-if="mode === 'edit'" :disabled="disabled || isPending" @click="emit('cancel')"
      >取消</el-button
    >
    <el-button type="primary" :disabled="disabled || isPending" @click="handleSend">{{
      submitLabel
    }}</el-button>
  </div>
</template>
