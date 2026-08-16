<script setup lang="ts">
import { COMMENT_CONTENT_MAX_LENGTH } from '../constants/comment'

const props = withDefaults(
  defineProps<{
    mode: 'create' | 'reply' | 'edit'
    initialContent?: string
    isSubmitting?: boolean
    /** 回傳是否送出成功；用 prop callback（而非 emit）是因為要拿到非同步結果才能決定要不要
     *  清空輸入框，失敗（例如網路錯誤）時保留使用者剛打的內容，不強迫重打（見 L-02 code review）。 */
    onSubmit: (payload: { content: string; isAnonymous: boolean }) => Promise<boolean>
  }>(),
  {
    initialContent: '',
    isSubmitting: false,
  },
)

const emit = defineEmits<{
  (e: 'cancel'): void
}>()

const content = ref(props.initialContent)
const isAnonymous = ref(false)

const placeholder = computed(() => {
  if (props.mode === 'reply') return '回覆這則留言...'
  if (props.mode === 'edit') return '修改留言內容...'
  return '寫下你的留言...'
})

const submitLabel = computed(() => (props.mode === 'edit' ? '儲存' : '送出'))

const handleSubmit = async (): Promise<void> => {
  const trimmed = content.value.trim()
  if (!trimmed) {
    ElMessage.warning('留言內容不可為空')
    return
  }
  const success = await props.onSubmit({ content: trimmed, isAnonymous: isAnonymous.value })
  if (!success) return
  content.value = ''
  isAnonymous.value = false
}
</script>

<template>
  <div class="space-y-2">
    <el-input
      v-model="content"
      type="textarea"
      :rows="mode === 'edit' ? 2 : 3"
      :maxlength="COMMENT_CONTENT_MAX_LENGTH"
      :placeholder="placeholder"
      :disabled="isSubmitting"
      show-word-limit
    />
    <div class="flex items-center justify-between">
      <el-checkbox v-if="mode !== 'edit'" v-model="isAnonymous" :disabled="isSubmitting">
        匿名留言
      </el-checkbox>
      <span v-else />
      <div class="flex gap-2">
        <el-button
          v-if="mode !== 'create'"
          size="small"
          :disabled="isSubmitting"
          @click="emit('cancel')"
        >
          取消
        </el-button>
        <el-button size="small" type="primary" :loading="isSubmitting" @click="handleSubmit">
          {{ submitLabel }}
        </el-button>
      </div>
    </div>
  </div>
</template>
