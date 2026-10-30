<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { UserRole } from '@/core/types'
import GrantModuleBulkDialog from '../components/GrantModuleBulkDialog.vue'
import type { AdminUserItem } from '../types'

const {
  isLoading,
  loadError,
  fetchData,
  isSaving,
  userList,
  totalItems,
  queryParams,
  handleSearch,
  changePage,
  roleOptions,
  isLoadingRoles,
  showDialog,
  editForm,
  selfActionDisabledTitle,
  isSelfUser,
  openEdit,
  handleToggleActive,
  submitAndClose,
} = useAdminUser()

const { modules, isSavingBulkGrant, grantModuleBulk } = useAdminModule({ autoFetchModules: true })

const selectedUsers = ref<AdminUserItem[]>([])
const showGrantBulkDialog = ref(false)
const userTableRef = ref<{ clearSelection: () => void } | null>(null)

const handleSelectionChange = (selection: AdminUserItem[]): void => {
  selectedUsers.value = selection
}

const submitGrantBulk = async (moduleCode: string): Promise<void> => {
  const ok = await grantModuleBulk(
    moduleCode,
    selectedUsers.value.map((u) => u.id),
  )
  if (ok) {
    showGrantBulkDialog.value = false
    userTableRef.value?.clearSelection()
    selectedUsers.value = []
  }
}
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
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
      placeholder="搜尋帳號、信箱、暱稱..."
      @search="handleSearch"
    />

    <div v-if="selectedUsers.length > 0" class="flex items-center justify-between">
      <span class="text-sm text-gray-500 dark:text-gray-400">
        已選取 {{ selectedUsers.length }} 位使用者
      </span>
      <el-button type="primary" size="small" @click="showGrantBulkDialog = true">
        批量授權模組
      </el-button>
    </div>

    <div
      class="relative min-h-100 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 p-4"
    >
      <BaseLoading :active="isLoading" text="載入資料中..." theme="blue" />

      <el-table
        v-if="!isLoading || userList.length > 0"
        ref="userTableRef"
        :data="userList"
        style="width: 100%"
        class="custom-table"
        :header-cell-style="{ background: 'transparent', color: '#9CA3AF', fontWeight: 'bold' }"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="45" />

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
                row.role_name === UserRole.ADMIN
                  ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                  : row.role_name === UserRole.USER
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
            <span class="text-xs text-gray-500">{{
              row.created_at ? toTpeCalendarDateYmd(row.created_at) : ''
            }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="100" :align="'right'">
          <template #default="{ row }">
            <div class="flex items-center justify-end gap-1">
              <button
                type="button"
                :disabled="isSelfUser(row)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-orange-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-gray-400"
                :title="isSelfUser(row) ? selfActionDisabledTitle : row.is_active ? '停權' : '啟用'"
                :aria-label="
                  isSelfUser(row)
                    ? `${selfActionDisabledTitle}：${row.username}`
                    : `${row.is_active ? '停權' : '啟用'}使用者 ${row.username}`
                "
                @click="handleToggleActive(row)"
              >
                <el-icon><component :is="row.is_active ? 'i-ep-lock' : 'i-ep-unlock'" /></el-icon>
              </button>
              <button
                type="button"
                :disabled="isSelfUser(row)"
                class="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-gray-400"
                :title="isSelfUser(row) ? selfActionDisabledTitle : '編輯角色'"
                :aria-label="
                  isSelfUser(row)
                    ? `${selfActionDisabledTitle}：${row.username}`
                    : `編輯使用者 ${row.username} 的角色`
                "
                @click="openEdit(row)"
              >
                <el-icon><i-ep-edit /></el-icon>
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <BaseLoadError
        v-if="!isLoading && loadError"
        message="使用者清單暫時無法載入，請稍後再試一次"
        @retry="fetchData"
      />
      <BaseEmptyState
        v-else-if="!isLoading && userList.length === 0"
        title="沒有符合條件的使用者"
        description="請調整搜尋條件後再試一次"
      />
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
      :loading="isSaving"
      width="400px"
      @confirm="submitAndClose"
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
          <el-select
            v-model="editForm.role_id"
            class="w-full"
            size="large"
            :loading="isLoadingRoles"
          >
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

    <GrantModuleBulkDialog
      v-model="showGrantBulkDialog"
      :modules="modules"
      :user-count="selectedUsers.length"
      :is-submitting="isSavingBulkGrant"
      @submit="submitGrantBulk"
    />
  </div>
</template>
