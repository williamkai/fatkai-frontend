<script setup lang="ts">
import {
  CHAT_ROOM_NAME_MAX_LENGTH,
  CHAT_ROOM_PASSWORD_MAX_BYTES,
  CHAT_ROOM_PASSWORD_MIN_LENGTH,
} from '../constants'
import { exceedsPasswordByteLimit, getUtf8ByteLength } from '../utils/passwordBytes'
import type { ChatRoomUpdate } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    currentName: string
    isPublic: boolean
    isSubmitting?: boolean
    isDeleting?: boolean
  }>(),
  { isSubmitting: false, isDeleting: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: ChatRoomUpdate): void
  (e: 'delete'): void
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

const passwordTooLongMessage = `密碼過長，上限 ${CHAT_ROOM_PASSWORD_MAX_BYTES} bytes（中文一字約 3 bytes）`
const passwordHint = computed(
  () =>
    `${getUtf8ByteLength(password.value)} / ${CHAT_ROOM_PASSWORD_MAX_BYTES} bytes（中文一字約 3 bytes）`,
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
  if (password.value && exceedsPasswordByteLimit(password.value)) {
    ElMessage.warning(passwordTooLongMessage)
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

// 二次確認的 ElMessageBox 由 useChatRoom 的 deleteRoom()（confirmAndDelete）負責，這裡只單純轉發事件
const handleDelete = (): void => {
  emit('delete')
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
          placeholder="留空代表不變更密碼"
        />
        <p class="mt-1 text-xs text-gray-400">{{ passwordHint }}</p>
      </div>

      <div class="pt-4 border-t border-gray-100 dark:border-zinc-800">
        <p class="text-xs text-gray-400 mb-2">
          刪除聊天室後所有訊息與成員紀錄都會一併移除，且無法復原。
        </p>
        <el-button type="danger" plain :loading="isDeleting" @click="handleDelete">
          刪除聊天室
        </el-button>
      </div>
    </div>
  </BaseFormDialog>
</template>
