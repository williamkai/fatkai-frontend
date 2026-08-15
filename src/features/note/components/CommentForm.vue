<script setup lang="ts">
import { COMMENT_CONTENT_MAX_LENGTH } from '../constants/comment'

const props = withDefaults(
  defineProps<{
    mode: 'create' | 'reply' | 'edit'
    initialContent?: string
    isSubmitting?: boolean
  }>(),
  {
    initialContent: '',
    isSubmitting: false,
  },
)

const emit = defineEmits<{
  (e: 'submit', payload: { content: string; isAnonymous: boolean }): void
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

const handleSubmit = (): void => {
  const trimmed = content.value.trim()
  if (!trimmed) {
    ElMessage.warning('留言內容不可為空')
    return
  }
  emit('submit', { content: trimmed, isAnonymous: isAnonymous.value })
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
