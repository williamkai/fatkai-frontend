<script setup lang="ts">
import { Delete, Edit } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { onMounted, reactive, ref } from 'vue'

import { adminModuleAPI } from '../api'

import type { SystemModuleItem } from '../types'

import BaseCard from '@/components/Base/BaseCard.vue'
import BaseFormDialog from '@/components/Base/BaseFormDialog.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'

const modules = ref<SystemModuleItem[]>([])
const isLoadingModules = ref(false)
const showModuleDialog = ref(false)
const isSubmittingModule = ref(false)
const isEditingModule = ref(false)

const moduleForm = reactive({
  id: 0,
  code: '',
  name: '',
  description: '',
  is_active: true,
})

const fetchModules = async () => {
  isLoadingModules.value = true
  try {
    const res = await adminModuleAPI.listModules()
    if (res.result) modules.value = res.data
  } catch (error) {
    console.error(error)
  } finally {
    isLoadingModules.value = false
  }
}

const openModuleDialog = (item?: SystemModuleItem) => {
  if (item) {
    isEditingModule.value = true
    moduleForm.id = item.id
    moduleForm.code = item.code
    moduleForm.name = item.name
    moduleForm.description = item.description || ''
    moduleForm.is_active = item.is_active
  } else {
    isEditingModule.value = false
    moduleForm.id = 0
    moduleForm.code = ''
    moduleForm.name = ''
    moduleForm.description = ''
    moduleForm.is_active = true
  }
  showModuleDialog.value = true
}

const submitModule = async () => {
  if (!moduleForm.code || !moduleForm.name) {
    ElMessage.warning('請填寫代碼與名稱')
    return
  }
  isSubmittingModule.value = true
  try {
    if (isEditingModule.value) {
      await adminModuleAPI.updateModule(moduleForm.id, {
        name: moduleForm.name,
        description: moduleForm.description,
        is_active: moduleForm.is_active,
      })
      ElMessage.success('模組更新成功')
    } else {
      await adminModuleAPI.createModule({
        code: moduleForm.code,
        name: moduleForm.name,
        description: moduleForm.description,
      })
      ElMessage.success('模組建立成功')
    }
    showModuleDialog.value = false
    fetchModules()
  } catch (error) {
    console.error(error)
  } finally {
    isSubmittingModule.value = false
  }
}

const deleteModule = async (id: number, name: string) => {
  try {
    await ElMessageBox.confirm(`確定要刪除模組「${name}」嗎？相關權限將一併移除。`, '警告', {
      type: 'warning',
    })
    await adminModuleAPI.deleteModule(id)
    ElMessage.success('刪除成功')
    fetchModules()
  } catch (e) {
    if (e !== 'cancel') console.error(e)
  }
}

onMounted(() => {
  fetchModules()
})
</script>

<template>
  <BaseCard class="relative min-h-[400px]">
    <BaseLoading :active="isLoadingModules" theme="indigo" />

    <div class="mb-4 flex justify-center">
      <button
        @click="openModuleDialog()"
        class="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold shadow-md hover:bg-indigo-700 transition-all active:scale-95"
      >
        + 新增模組
      </button>
    </div>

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

      <el-table-column label="操作" width="100" :align="'right'">
        <template #default="{ row }">
          <div class="flex items-center justify-end gap-1">
            <button
              @click="openModuleDialog(row)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 transition-colors"
            >
              <el-icon><Edit /></el-icon>
            </button>
            <button
              @click="deleteModule(row.id, row.name)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
            >
              <el-icon><Delete /></el-icon>
            </button>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </BaseCard>

  <BaseFormDialog
    v-model="showModuleDialog"
    :title="isEditingModule ? '編輯模組' : '新增模組'"
    :loading="isSubmittingModule"
    width="450px"
    @confirm="submitModule"
  >
    <el-form :model="moduleForm" label-position="top" class="pt-2">
      <el-form-item label="模組代碼 (Code)">
        <el-input
          v-model="moduleForm.code"
          :disabled="isEditingModule"
          placeholder="如: DIET_LOG"
        />
        <p v-if="!isEditingModule" class="text-[10px] text-gray-400 mt-1">
          建立後不可修改，需與系統常數對齊。
        </p>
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
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
