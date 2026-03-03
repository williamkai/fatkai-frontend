<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Check, Close } from '@element-plus/icons-vue'

import {
  adminModuleAPI,
  type UserModuleAccessItem,
  type AccessLogQueryParams,
} from '@/api/admin/system-module'

import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import BaseCard from '@/components/Base/BaseCard.vue'

const accessLogs = ref<UserModuleAccessItem[]>([])
const isLoadingLogs = ref(false)
const totalLogs = ref(0)
const logParams = reactive<AccessLogQueryParams>({
  page: 1,
  per_page: 10,
  status: '', // 空字串代表全部
})

const fetchAccessLogs = async () => {
  isLoadingLogs.value = true
  try {
    const params = { ...logParams }
    if (!params.status) delete params.status

    const res = await adminModuleAPI.listAccessLogs(params)
    if (res.result) {
      accessLogs.value = res.data.items
      totalLogs.value = res.data.total
    }
  } catch (error) {
    console.error(error)
  } finally {
    isLoadingLogs.value = false
  }
}

const handleStatusChange = () => {
  logParams.page = 1
  fetchAccessLogs()
}

const handleGrant = async (userId: number, moduleCode: string) => {
  try {
    await adminModuleAPI.grantModule(userId, moduleCode)
    ElMessage.success('已核准權限')
    fetchAccessLogs()
  } catch (error) {
    console.error(error)
  }
}

const handleRevoke = async (userId: number, moduleCode: string) => {
  try {
    await ElMessageBox.confirm('確定要撤銷/拒絕此使用者的模組權限嗎？', '確認操作')
    await adminModuleAPI.revokeModule(userId, moduleCode)
    ElMessage.success('已撤銷/拒絕權限')
    fetchAccessLogs()
  } catch (e) {
    if (e !== 'cancel') console.error(e)
  }
}

onMounted(() => {
  fetchAccessLogs()
})
</script>

<template>
  <BaseCard class="relative min-h-[400px]">
    <BaseLoading :active="isLoadingLogs" theme="indigo" />

    <div class="mb-4 flex justify-center">
      <el-radio-group
        :model-value="logParams.status ?? ''"
        @update:model-value="logParams.status = $event as string"
        @change="handleStatusChange"
        size="small"
      >
        <el-radio-button label="">全部</el-radio-button>
        <el-radio-button label="pending">待審核</el-radio-button>
        <el-radio-button label="active">已開通</el-radio-button>
        <el-radio-button label="rejected">已拒絕</el-radio-button>
      </el-radio-group>
    </div>

    <el-table :data="accessLogs" style="width: 100%">
      <el-table-column label="使用者" min-width="150">
        <template #default="{ row }">
          <div class="flex flex-col">
            <span class="font-bold text-gray-900 dark:text-white">{{
              row.username || '未設定'
            }}</span>
            <span class="text-xs text-gray-400">{{ row.email }}</span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="申請模組" prop="module_name" min-width="120">
        <template #default="{ row }">
          <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ row.module_name }}</span>
          <span class="text-[10px] text-gray-400 block">{{ row.module_code }}</span>
        </template>
      </el-table-column>

      <el-table-column label="狀態" width="100" align="center">
        <template #default="{ row }">
          <el-tag
            :type="
              row.status === 'active' ? 'success' : row.status === 'pending' ? 'warning' : 'info'
            "
            size="small"
            effect="light"
            round
          >
            {{
              row.status === 'active' ? '已開通' : row.status === 'pending' ? '待審核' : '已拒絕'
            }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="申請時間" width="120">
        <template #default="{ row }">
          <span class="text-xs text-gray-500">{{ row.created_at?.split('T')[0] }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="120" align="right">
        <template #default="{ row }">
          <div class="flex items-center justify-end gap-1">
            <button
              v-if="row.status !== 'active'"
              @click="handleGrant(row.user_id, row.module_code)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-green-500 transition-colors"
              title="核准開通"
            >
              <el-icon><Check /></el-icon>
            </button>
            <button
              v-if="row.status !== 'rejected'"
              @click="handleRevoke(row.user_id, row.module_code)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
              title="拒絕/撤銷"
            >
              <el-icon><Close /></el-icon>
            </button>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <BasePagination
      :total="totalLogs"
      :page-size="logParams.per_page ?? 10"
      :current-page="logParams.page ?? 1"
      @update:current-page="logParams.page = $event"
      theme="indigo"
      @change="fetchAccessLogs"
    />
  </BaseCard>
</template>
