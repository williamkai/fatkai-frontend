<script setup lang="ts">
import {
  CHAT_ROOM_NAME_MAX_LENGTH,
  CHAT_ROOM_PASSWORD_MAX_LENGTH,
  CHAT_ROOM_PASSWORD_MIN_LENGTH,
} from '../constants'
import type { ChatRoomUpdate } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    currentName: string
    isPublic: boolean
    isSubmitting?: boolean
  }>(),
  { isSubmitting: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: ChatRoomUpdate): void
}>()

const name = ref(props.currentName)
const password = ref('')

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      name.value = props.currentName
      password.value = ''
    }
  },
)

const handleConfirm = (): void => {
  const trimmedName = name.value.trim()
  if (!trimmedName) {
    ElMessage.warning('請輸入房間名稱')
    return
  }
  if (password.value && password.value.length < CHAT_ROOM_PASSWORD_MIN_LENGTH) {
    ElMessage.warning(`密碼至少需要 ${CHAT_ROOM_PASSWORD_MIN_LENGTH} 個字元`)
    return
  }

  const payload: ChatRoomUpdate = {}
  if (trimmedName !== props.currentName) payload.name = trimmedName
  if (password.value) payload.password = password.value

  if (Object.keys(payload).length === 0) {
    emit('update:modelValue', false)
    return
  }
  emit('submit', payload)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="編輯房間設定"
    confirm-text="儲存"
    :loading="isSubmitting"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
  >
    <div class="space-y-4">
      <div>
        <label class="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1">
          房間名稱
        </label>
        <el-input
          v-model="name"
          :maxlength="CHAT_ROOM_NAME_MAX_LENGTH"
          placeholder="輸入房間名稱"
        />
      </div>

      <p v-if="isPublic" class="text-xs text-gray-400">公開房間無需密碼。</p>
      <div v-else>
        <label class="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1">
          加入密碼
        </label>
        <el-input
          v-model="password"
          type="password"
          show-password
          :maxlength="CHAT_ROOM_PASSWORD_MAX_LENGTH"
          placeholder="留空代表不變更密碼"
        />
      </div>
    </div>
  </BaseFormDialog>
</template>
