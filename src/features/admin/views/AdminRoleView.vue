<script setup lang="ts">
import type { RoleItem } from '../types'

const { roles, isLoading, isSaving, updateRole } = useAdminRole()

const showDialog = ref(false)

const form = reactive({
  id: 0,
  name: '',
  display_name: '',
})

const openDialog = (item: RoleItem) => {
  form.id = item.id
  form.name = item.name
  form.display_name = item.display_name
  showDialog.value = true
}

const handleSubmit = async () => {
  if (!form.display_name) {
    ElMessage.warning('請填寫顯示名稱')
    return
  }

  const isSuccess = await updateRole(form.id, {
    display_name: form.display_name,
  })

  if (isSuccess) {
    showDialog.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="角色管理"
      subtitle="v1 僅支援 admin／user 兩種系統角色；功能權限請至「模組審核」管理"
      icon="🛡️"
      theme="orange"
      layout="center"
    />

    <div
      class="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4 relative min-h-100"
    >
      <BaseLoading :active="isLoading" theme="orange" />

      <el-table :data="roles" style="width: 100%" class="custom-table">
        <el-table-column label="角色代碼 (Name)" prop="name" width="160">
          <template #default="{ row }">
            <span
              class="font-mono text-xs font-bold bg-orange-50 dark:bg-orange-900/20 px-2 py-1 rounded text-orange-600 dark:text-orange-400"
            >
              {{ row.name }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="顯示名稱" prop="display_name" width="200">
          <template #default="{ row }">
            <span class="font-bold text-gray-900 dark:text-white">{{ row.display_name }}</span>
          </template>
        </el-table-column>

        <el-table-column label="說明" min-width="250">
          <template #default="{ row }">
            <span class="text-xs text-gray-500 dark:text-gray-400">
              {{
                row.name === 'admin'
                  ? '管理員：可進入後台，擁有全部模組存取權'
                  : '一般會員：模組權限由審核流程決定'
              }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="預設角色" width="100" :align="'center'">
          <template #default="{ row }">
            <el-tag v-if="row.is_default" type="success" size="small" effect="light" round
              >預設</el-tag
            >
          </template>
        </el-table-column>

        <el-table-column label="操作" width="80" :align="'right'">
          <template #default="{ row }">
            <button
              @click="openDialog(row)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-orange-600 transition-colors"
            >
              <el-icon><i-ep-edit /></el-icon>
            </button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <BaseFormDialog
      v-model="showDialog"
      title="編輯角色顯示名稱"
      :loading="isSaving"
      width="400px"
      @confirm="handleSubmit"
    >
      <el-form :model="form" label-position="top" class="pt-2">
        <el-form-item label="角色代碼">
          <el-input v-model="form.name" disabled />
        </el-form-item>
        <el-form-item label="顯示名稱">
          <el-input v-model="form.display_name" placeholder="如：一般會員" />
        </el-form-item>
      </el-form>
    </BaseFormDialog>
  </div>
</template>

<style scoped>
:deep(.el-table) {
  --el-table-border-color: transparent;
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: transparent;
}
:deep(.dark .el-table) {
  --el-table-text-color: #e4e4e7;
  --el-table-header-text-color: #9ca3af;
}
:deep(.el-table th.el-table__cell) {
  border-bottom: 1px solid #f3f4f6;
}
:deep(.dark .el-table th.el-table__cell) {
  border-bottom: 1px solid #3f3f46;
}
:deep(.el-table td.el-table__cell) {
  border-bottom: 1px solid #f9fafb;
}
:deep(.dark .el-table td.el-table__cell) {
  border-bottom: 1px solid #27272a;
}
:deep(.el-table__inner-wrapper::before) {
  display: none;
}
</style>
