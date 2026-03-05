<script setup lang="ts">
import { Edit, Lock, Unlock } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { onMounted, ref } from 'vue'

import { useBaseList } from '@/composables/useBaseList'
import { UserRole } from '@/core/types'
import { adminUserAPI } from '../api'
import type { AdminUserItem, AdminUserQueryParams } from '../types'

// 共用元件
import BaseFormDialog from '@/components/Base/BaseFormDialog.vue'
import BaseListToolbar from '@/components/Base/BaseListToolbar.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import PageHeader from '@/components/Base/PageHeader.vue'

// 1. 列表與分頁邏輯
const {
  isLoading,
  list: userList,
  total: totalItems,
  queryParams,
  fetchData,
  handleSearch,
  changePage,
} = useBaseList<AdminUserItem, AdminUserQueryParams>(adminUserAPI, {
  page: 1,
  per_page: 10,
  keyword: '',
})

// 2. 編輯對話框狀態
const showDialog = ref(false)
const isSubmitting = ref(false)
const editForm = ref<{ id: number; role_id: number; is_active: boolean } | null>(null)

// 角色選項 (對應系統定義)
const roleOptions = [
  { label: '系統管理員', value: UserRole.ADMIN },
  { label: '正式會員', value: UserRole.USER },
]

// 3. 互動操作
const openEdit = (user: AdminUserItem) => {
  editForm.value = {
    id: user.id,
    role_id: user.role_id,
    is_active: user.is_active,
  }
  showDialog.value = true
}

const handleStatusToggle = async (user: AdminUserItem) => {
  try {
    const action = user.is_active ? '停權' : '啟用'
    await ElMessageBox.confirm(`確定要${action}帳號「${user.username}」嗎？`, '狀態變更', {
      type: 'warning',
      confirmButtonText: '確認',
      cancelButtonText: '取消',
    })

    await adminUserAPI.updateStatus(user.id, { is_active: !user.is_active })
    ElMessage.success(`已${action}該帳號`)
    fetchData()
  } catch (e) {
    if (e !== 'cancel') console.error(e)
  }
}

const handleSubmit = async () => {
  if (!editForm.value) return
  isSubmitting.value = true
  try {
    await adminUserAPI.updateStatus(editForm.value.id, {
      role_id: editForm.value.role_id,
      is_active: editForm.value.is_active,
    })
    ElMessage.success('更新成功')
    showDialog.value = false
    fetchData()
  } catch (error) {
    console.error(error)
  } finally {
    isSubmitting.value = false
  }
}

onMounted(() => {
  fetchData()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="使用者管理"
      subtitle="管理系統帳號、權限與狀態"
      icon="👥"
      theme="blue"
      layout="center"
    />

    <BaseListToolbar
      :keyword="queryParams.keyword ?? ''"
      @update:keyword="queryParams.keyword = $event"
      :show-view-mode="false"
      placeholder="搜尋帳號、信箱..."
      @search="handleSearch"
    />

    <div
      class="relative min-h-[400px] bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4"
    >
      <BaseLoading :active="isLoading" text="載入資料中..." theme="blue" />

      <el-table
        v-if="!isLoading || userList.length > 0"
        :data="userList"
        style="width: 100%"
        class="custom-table"
        :header-cell-style="{ background: 'transparent', color: '#9CA3AF', fontWeight: 'bold' }"
      >
        <el-table-column label="使用者" min-width="200">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <div
                class="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center font-bold shrink-0"
              >
                {{ row.username?.charAt(0).toUpperCase() || 'U' }}
              </div>
              <div class="flex flex-col min-w-0">
                <span class="font-bold text-gray-900 dark:text-white truncate">{{
                  row.username || '未設定'
                }}</span>
                <span class="text-xs text-gray-400 truncate">{{ row.email }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="角色" width="120">
          <template #default="{ row }">
            <span
              class="px-2.5 py-1 rounded-md text-xs font-bold"
              :class="
                row.role_id === UserRole.ADMIN
                  ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                  : row.role_id === UserRole.USER
                    ? 'bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-gray-400'
                    : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
              "
            >
              {{ row.role_name }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="狀態" width="100" :align="'center'">
          <template #default="{ row }">
            <el-tag :type="row.is_active ? 'success' : 'danger'" size="small" effect="light" round>
              {{ row.is_active ? '啟用' : '停權' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="註冊時間" width="120">
          <template #default="{ row }">
            <span class="text-xs text-gray-500">{{ row.created_at?.split('T')[0] }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100" :align="'right'">
          <template #default="{ row }">
            <div class="flex items-center justify-end gap-1">
              <button
                @click="handleStatusToggle(row)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 transition-colors"
                :title="row.is_active ? '停權' : '啟用'"
              >
                <el-icon><component :is="row.is_active ? Lock : Unlock" /></el-icon>
              </button>
              <button
                @click="openEdit(row)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 transition-colors"
                title="編輯角色"
              >
                <el-icon><Edit /></el-icon>
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <BasePagination
      :total="totalItems"
      :page-size="queryParams.per_page ?? 10"
      :current-page="queryParams.page ?? 1"
      theme="blue"
      @change="changePage"
    />

    <BaseFormDialog
      v-model="showDialog"
      title="編輯使用者狀態"
      :loading="isSubmitting"
      width="400px"
      @confirm="handleSubmit"
    >
      <div v-if="editForm" class="space-y-5 pt-2">
        <div>
          <label class="block text-xs font-bold text-gray-500 mb-2">帳號狀態</label>
          <el-switch
            v-model="editForm.is_active"
            active-text="啟用"
            inactive-text="停權"
            inline-prompt
          />
        </div>
        <div>
          <label class="block text-xs font-bold text-gray-500 mb-2">系統角色</label>
          <el-select v-model="editForm.role_id" class="w-full" size="large">
            <el-option
              v-for="role in roleOptions"
              :key="role.value"
              :label="role.label"
              :value="role.value"
            />
          </el-select>
        </div>
      </div>
    </BaseFormDialog>
  </div>
</template>
