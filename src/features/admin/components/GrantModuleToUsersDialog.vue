<script setup lang="ts">
import { BULK_GRANT_MODULE_MAX_USERS } from '../types'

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

const { userOptions, isSearchingUsers, isSelectingAll, searchUsers, selectAllUsers } =
  useAdminUserSearch()

const selectedUserIds = ref<number[]>([])

const handleSelectAll = async (): Promise<void> => {
  const users = await selectAllUsers()
  selectedUserIds.value = users.map((user) => user.id)
}

const handleSubmit = (): void => {
  if (selectedUserIds.value.length === 0) {
    ElMessage.warning('請至少選擇一位使用者')
    return
  }
  // Select 的 multiple-limit 只擋手動選取；全選、貼上等路徑在提交邊界再驗一次（後端單次上限 100 位）
  if (selectedUserIds.value.length > BULK_GRANT_MODULE_MAX_USERS) {
    ElMessage.warning(`單次最多可開通 ${BULK_GRANT_MODULE_MAX_USERS} 位使用者`)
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
            :multiple-limit="BULK_GRANT_MODULE_MAX_USERS"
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
          <el-button :loading="isSelectingAll" @click="handleSelectAll"
            >選取前 {{ BULK_GRANT_MODULE_MAX_USERS }} 位使用者</el-button
          >
        </div>
      </el-form-item>
    </el-form>
    <p class="text-xs text-gray-500 dark:text-gray-400">
      批量選取僅載入前 {{ BULK_GRANT_MODULE_MAX_USERS }} 位使用者；其他使用者請用搜尋加入。
      單次最多可開通給
      {{ BULK_GRANT_MODULE_MAX_USERS }}
      位使用者；不影響之後新註冊的使用者（新使用者的預設模組由系統另外設定）。
    </p>
  </BaseFormDialog>
</template>
