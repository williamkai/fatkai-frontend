<script setup lang="ts">
import GrantModuleToUsersDialog from './GrantModuleToUsersDialog.vue'
import type { SystemModuleItem } from '../types'

const {
  modules,
  isLoadingModules,
  isSavingModule,
  showModuleDialog,
  moduleForm,
  openModuleEdit,
  submitModuleAndClose,
  isSavingBulkGrant,
  grantModuleBulk,
} = useAdminModule({
  autoFetchModules: true,
})

const showGrantDialog = ref(false)
const grantTarget = ref<SystemModuleItem | null>(null)

const openGrantDialog = (module: SystemModuleItem): void => {
  grantTarget.value = module
  showGrantDialog.value = true
}

const submitGrantBulk = async (userIds: number[]): Promise<void> => {
  if (!grantTarget.value) return
  const ok = await grantModuleBulk(grantTarget.value.code, userIds)
  if (ok) showGrantDialog.value = false
}
</script>

<template>
  <BaseCard class="relative min-h-100">
    <BaseLoading :active="isLoadingModules" theme="indigo" />

    <p class="mb-4 text-center text-xs text-gray-500 dark:text-gray-400">
      模組代碼由後端常數與啟動初始化維護；此處僅可編輯顯示名稱、描述與啟停。
    </p>

    <el-table :data="modules" style="width: 100%">
      <el-table-column label="代碼 (Code)" prop="code" width="150">
        <template #default="{ row }">
          <span class="font-mono text-xs font-bold px-2 py-1 rounded app-border app-text-muted">
            {{ row.code }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="模組名稱" prop="name" min-width="150">
        <template #default="{ row }">
          <span class="font-bold">{{ row.name }}</span>
        </template>
      </el-table-column>

      <el-table-column label="狀態" width="100" :align="'center'">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'info'" size="small" effect="light" round>
            {{ row.is_active ? '啟用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="120" :align="'right'">
        <template #default="{ row }">
          <div class="flex items-center justify-end gap-1">
            <button
              type="button"
              @click="openGrantDialog(row)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-green-500 transition-colors"
              title="批量授權"
              :aria-label="`批量授權模組 ${row.name}`"
            >
              <el-icon><i-ep-user /></el-icon>
            </button>
            <button
              type="button"
              @click="openModuleEdit(row)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 transition-colors"
              :aria-label="`編輯模組 ${row.name}`"
            >
              <el-icon><i-ep-edit /></el-icon>
            </button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </BaseCard>

  <BaseFormDialog
    v-model="showModuleDialog"
    title="編輯模組"
    :loading="isSavingModule"
    width="450px"
    @confirm="submitModuleAndClose"
  >
    <el-form :model="moduleForm" label-position="top" class="pt-2">
      <el-form-item label="模組代碼 (Code)">
        <el-input v-model="moduleForm.code" disabled />
        <p class="text-[10px] text-gray-400 mt-1">代碼由後端定義，不可在此新增或修改。</p>
      </el-form-item>
      <el-form-item label="模組名稱">
        <el-input v-model="moduleForm.name" placeholder="如: 飲食紀錄模組" />
      </el-form-item>
      <el-form-item label="模組描述">
        <el-input
          v-model="moduleForm.description"
          type="textarea"
          :rows="2"
          placeholder="簡短描述此模組的功能"
        />
      </el-form-item>
      <el-form-item label="狀態">
        <el-switch v-model="moduleForm.is_active" active-text="啟用" inactive-text="停用" />
        <p class="text-[10px] text-gray-400 mt-1 w-full">
          停用後所有一般使用者立即無法使用此模組（Admin 除外），授權保留，重新啟用即恢復。
        </p>
      </el-form-item>
    </el-form>
  </BaseFormDialog>

  <GrantModuleToUsersDialog
    v-if="grantTarget"
    v-model="showGrantDialog"
    :module-code="grantTarget.code"
    :module-name="grantTarget.name"
    :is-submitting="isSavingBulkGrant"
    @submit="submitGrantBulk"
  />
</template>
