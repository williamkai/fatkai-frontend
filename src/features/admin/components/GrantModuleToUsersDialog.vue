<script setup lang="ts">
import { adminUserAPI } from '../api'
import { BULK_GRANT_MODULE_MAX_USERS } from '../types'
import type { AdminUserItem } from '../types'

defineProps<{
  modelValue: boolean
  moduleCode: string
  moduleName: string
  isSubmitting: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', userIds: number[]): void
}>()

const selectedUserIds = ref<number[]>([])
const userOptions = ref<AdminUserItem[]>([])
const isSearchingUsers = ref(false)
const isSelectingAll = ref(false)

const searchUsers = async (keyword: string): Promise<void> => {
  isSearchingUsers.value = true
  try {
    const res = await adminUserAPI.list({ keyword, per_page: 20 })
    userOptions.value = res.result ? res.data.items : []
  } finally {
    isSearchingUsers.value = false
  }
}

const selectAllUsers = async (): Promise<void> => {
  isSelectingAll.value = true
  try {
    const res = await adminUserAPI.list({ per_page: BULK_GRANT_MODULE_MAX_USERS })
    if (!res.result) return
    userOptions.value = res.data.items
    selectedUserIds.value = res.data.items.map((user) => user.id)
    if (res.data.total > BULK_GRANT_MODULE_MAX_USERS) {
      ElMessage.warning(`目前使用者數超過單次上限 ${BULK_GRANT_MODULE_MAX_USERS} 位，僅選取前 ${BULK_GRANT_MODULE_MAX_USERS} 位`)
    }
  } finally {
    isSelectingAll.value = false
  }
}

const handleSubmit = (): void => {
  if (selectedUserIds.value.length === 0) {
    ElMessage.warning('請至少選擇一位使用者')
    return
  }
  emit('submit', selectedUserIds.value)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    :title="`批量授權「${moduleName}」`"
    :loading="isSubmitting"
    width="480px"
    confirm-text="開通"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form label-position="top" class="pt-2">
      <el-form-item label="選擇使用者">
        <div class="flex w-full items-center gap-2">
          <el-select
            v-model="selectedUserIds"
            multiple
            filterable
            remote
            reserve-keyword
            placeholder="輸入帳號或信箱搜尋"
            :remote-method="searchUsers"
            :loading="isSearchingUsers"
            class="w-full"
          >
            <el-option
              v-for="user in userOptions"
              :key="user.id"
              :label="`${user.username || '未設定'}（${user.email}）`"
              :value="user.id"
            />
          </el-select>
          <el-button :loading="isSelectingAll" @click="selectAllUsers">全選目前使用者</el-button>
        </div>
      </el-form-item>
    </el-form>
    <p class="text-xs text-gray-500 dark:text-gray-400">
      單次最多可開通給 {{ BULK_GRANT_MODULE_MAX_USERS }} 位使用者；不影響之後新註冊的使用者（新使用者的預設模組由系統另外設定）。
    </p>
  </BaseFormDialog>
</template>
