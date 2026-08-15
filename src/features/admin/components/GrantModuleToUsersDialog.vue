<script setup lang="ts">
import { adminUserAPI } from '../api'
import type { AdminUserItem } from '../types'

const props = defineProps<{
  modelValue: boolean
  moduleCode: string
  moduleName: string
  isSubmitting: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', userIds: number[] | undefined): void
}>()

const target = ref<'all' | 'specific'>('all')
const selectedUserIds = ref<number[]>([])
const userOptions = ref<AdminUserItem[]>([])
const isSearchingUsers = ref(false)

const searchUsers = async (keyword: string): Promise<void> => {
  isSearchingUsers.value = true
  try {
    const res = await adminUserAPI.list({ keyword, per_page: 20 })
    userOptions.value = res.result ? res.data.items : []
  } finally {
    isSearchingUsers.value = false
  }
}

const handleSubmit = async (): Promise<void> => {
  if (target.value === 'specific' && selectedUserIds.value.length === 0) {
    ElMessage.warning('請至少選擇一位使用者')
    return
  }

  if (target.value === 'all') {
    try {
      await ElMessageBox.confirm(
        `確定要將「${props.moduleName}」開通給目前全部使用者嗎？`,
        '確認操作',
      )
    } catch {
      return
    }
    emit('submit', undefined)
    return
  }

  emit('submit', selectedUserIds.value)
}
</script>

<template>
  <BaseFormDialog
    :model-value="props.modelValue"
    :title="`批量授權「${moduleName}」`"
    :loading="isSubmitting"
    width="480px"
    confirm-text="開通"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <el-form label-position="top" class="pt-2">
      <el-form-item label="授權對象">
        <el-radio-group v-model="target">
          <el-radio value="all">全部使用者</el-radio>
          <el-radio value="specific">指定使用者</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="target === 'specific'" label="選擇使用者">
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
      </el-form-item>
    </el-form>
    <p v-if="target === 'all'" class="text-xs text-amber-600 dark:text-amber-400">
      將開通給「目前」全部使用者，不影響之後新註冊的使用者（新使用者的預設模組由系統另外設定）。
    </p>
  </BaseFormDialog>
</template>
