<script setup lang="ts">
import {
  CHAT_ROOM_NAME_MAX_LENGTH,
  CHAT_ROOM_PASSWORD_MAX_LENGTH,
  CHAT_ROOM_PASSWORD_MIN_LENGTH,
} from '../constants'
import type { ChatRoomCreate } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    isSubmitting?: boolean
  }>(),
  { isSubmitting: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: ChatRoomCreate): void
}>()

const name = ref('')
const isPublic = ref(false)
const password = ref('')

const resetForm = (): void => {
  name.value = ''
  isPublic.value = false
  password.value = ''
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) resetForm()
  },
)

const handleConfirm = (): void => {
  const trimmedName = name.value.trim()
  if (!trimmedName) {
    ElMessage.warning('請輸入房間名稱')
    return
  }
  if (!isPublic.value && password.value.length < CHAT_ROOM_PASSWORD_MIN_LENGTH) {
    ElMessage.warning(`非公開房間密碼至少需要 ${CHAT_ROOM_PASSWORD_MIN_LENGTH} 個字元`)
    return
  }
  emit('submit', {
    name: trimmedName,
    is_public: isPublic.value,
    password: isPublic.value ? undefined : password.value,
  })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="建立聊天室"
    confirm-text="建立"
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

      <el-checkbox v-model="isPublic">公開房間（任何登入者免密碼即可加入）</el-checkbox>

      <div v-if="!isPublic">
        <label class="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-1">
          加入密碼
        </label>
        <el-input
          v-model="password"
          type="password"
          show-password
          :maxlength="CHAT_ROOM_PASSWORD_MAX_LENGTH"
          :placeholder="`至少 ${CHAT_ROOM_PASSWORD_MIN_LENGTH} 個字元`"
        />
      </div>
    </div>
  </BaseFormDialog>
</template>
