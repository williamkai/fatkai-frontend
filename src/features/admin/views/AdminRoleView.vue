<script setup lang="ts">
import { Delete, Edit } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { onMounted, reactive, ref } from 'vue'

// 假設你的 API 封裝在此路徑，若有差異請微調
import { adminRoleAPI } from '../api'
import type { RoleItem } from '../types'

import BaseFormDialog from '@/components/Base/BaseFormDialog.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import PageHeader from '@/components/Base/PageHeader.vue'

// --- 狀態管理 ---
const roles = ref<RoleItem[]>([])
const isLoading = ref(false)
const showDialog = ref(false)
const isSubmitting = ref(false)
const isEditing = ref(false)

const form = reactive({
  id: 0,
  name: '',
  display_name: '',
  is_default: false,
  permissions: [] as string[],
})

// --- API 邏輯 ---
const fetchRoles = async () => {
  isLoading.value = true
  try {
    const res = await adminRoleAPI.list()
    if (res.result) roles.value = res.data
  } catch (error) {
    console.error(error)
  } finally {
    isLoading.value = false
  }
}

const openDialog = (item?: RoleItem) => {
  if (item) {
    isEditing.value = true
    form.id = item.id
    form.name = item.name
    form.display_name = item.display_name
    form.is_default = item.is_default
    // 確保深拷貝陣列，避免直接改動到表格資料
    form.permissions = [...(item.permissions || [])]
  } else {
    isEditing.value = false
    form.id = 0
    form.name = ''
    form.display_name = ''
    form.is_default = false
    form.permissions = []
  }
  showDialog.value = true
}

const handleSubmit = async () => {
  if (!form.name || !form.display_name) {
    ElMessage.warning('請填寫角色代碼與顯示名稱')
    return
  }
  isSubmitting.value = true
  try {
    if (isEditing.value) {
      await adminRoleAPI.update(form.id, {
        display_name: form.display_name,
        is_default: form.is_default,
        permissions: form.permissions,
      })
      ElMessage.success('角色更新成功')
    } else {
      await adminRoleAPI.create({
        name: form.name,
        display_name: form.display_name,
        is_default: form.is_default,
        permissions: form.permissions,
      })
      ElMessage.success('角色建立成功')
    }
    showDialog.value = false
    fetchRoles()
  } catch (error) {
    console.error(error)
  } finally {
    isSubmitting.value = false
  }
}

const handleDelete = async (id: number, name: string) => {
  try {
    await ElMessageBox.confirm(
      `確定要刪除角色「${name}」嗎？這可能影響該角色下的使用者。`,
      '嚴重警告',
      {
        type: 'error',
        confirmButtonText: '強制刪除',
        cancelButtonText: '取消',
      },
    )
    await adminRoleAPI.delete(id)
    ElMessage.success('刪除成功')
    fetchRoles()
  } catch (e) {
    if (e !== 'cancel') console.error(e)
  }
}

onMounted(() => {
  fetchRoles()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="角色與權限管理"
      subtitle="定義系統角色 (RBAC) 與預設權限配置"
      icon="🛡️"
      theme="orange"
      layout="center"
    />

    <div
      class="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4 relative min-h-[400px]"
    >
      <BaseLoading :active="isLoading" theme="orange" />

      <div class="mb-4 flex justify-center">
        <button
          @click="openDialog()"
          class="px-4 py-2 bg-orange-600 text-white rounded-xl text-sm font-bold shadow-md hover:bg-orange-700 transition-all active:scale-95"
        >
          + 新增角色
        </button>
      </div>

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

        <el-table-column label="顯示名稱" prop="display_name" width="160">
          <template #default="{ row }">
            <span class="font-bold text-gray-900 dark:text-white">{{ row.display_name }}</span>
          </template>
        </el-table-column>

        <el-table-column label="權限清單 (Permissions)" min-width="250">
          <template #default="{ row }">
            <div class="flex flex-wrap gap-1">
              <span
                v-if="!row.permissions || row.permissions.length === 0"
                class="text-xs text-gray-400"
                >無特殊權限</span
              >
              <el-tag
                v-for="perm in row.permissions"
                :key="perm"
                size="small"
                type="info"
                effect="plain"
                class="!border-gray-200 dark:!border-zinc-700"
              >
                {{ perm }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="預設角色" width="100" :align="'center'">
          <template #default="{ row }">
            <el-tag v-if="row.is_default" type="success" size="small" effect="light" round
              >預設</el-tag
            >
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100" :align="'right'">
          <template #default="{ row }">
            <div class="flex items-center justify-end gap-1">
              <button
                @click="openDialog(row)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-orange-600 transition-colors"
              >
                <el-icon><Edit /></el-icon>
              </button>
              <button
                @click="handleDelete(row.id, row.display_name)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
              >
                <el-icon><Delete /></el-icon>
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <BaseFormDialog
      v-model="showDialog"
      :title="isEditing ? '編輯角色' : '新增角色'"
      :loading="isSubmitting"
      width="500px"
      @confirm="handleSubmit"
    >
      <el-form :model="form" label-position="top" class="pt-2">
        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="角色代碼 (不可重複)">
            <el-input v-model="form.name" :disabled="isEditing" placeholder="如: editor" />
          </el-form-item>
          <el-form-item label="顯示名稱">
            <el-input v-model="form.display_name" placeholder="如: 編輯者" />
          </el-form-item>
        </div>

        <el-form-item label="權限清單 (輸入後按 Enter)">
          <el-select
            v-model="form.permissions"
            multiple
            filterable
            allow-create
            default-first-option
            :reserve-keyword="false"
            placeholder="請輸入 API 權限字串..."
            class="w-full"
          />
        </el-form-item>

        <el-form-item label="新註冊預設">
          <el-switch v-model="form.is_default" active-text="設為預設角色" />
          <p class="text-[10px] text-gray-400 w-full mt-1">
            若開啟，新註冊使用者將自動分配至此角色 (系統僅允許一個預設角色)。
          </p>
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
