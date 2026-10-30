<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import type { UserModuleAccessItem } from '../types'

const {
  accessLogs,
  isLoadingLogs,
  loadErrorLogs,
  isSavingAccess,
  totalLogs,
  logParams,
  fetchAccessLogs,
  changeLogStatus,
  grantModule,
  revokeModule,
} = useAdminModule({ autoFetchLogs: true })

const canRevoke = (status: UserModuleAccessItem['status']): boolean =>
  status === 'pending' || status === 'active'

const grantTitle = (status: UserModuleAccessItem['status']): string => {
  if (status === 'rejected') return '重新核准'
  if (status === 'revoked') return '重新開通'
  return '核准開通'
}

const revokeTitle = (status: UserModuleAccessItem['status']): string =>
  status === 'pending' ? '拒絕' : '撤銷'
</script>

<template>
  <BaseCard class="relative min-h-100">
    <BaseLoading :active="isLoadingLogs" theme="indigo" />

    <div class="mb-4 flex justify-center">
      <el-radio-group
        :model-value="logParams.status ?? ''"
        aria-label="模組權限狀態篩選"
        size="small"
        @update:model-value="changeLogStatus(String($event ?? ''))"
      >
        <el-radio-button value="">全部</el-radio-button>
        <el-radio-button value="pending">待審核</el-radio-button>
        <el-radio-button value="active">已開通</el-radio-button>
        <el-radio-button value="rejected">已拒絕</el-radio-button>
        <el-radio-button value="revoked">已撤銷</el-radio-button>
      </el-radio-group>
    </div>

    <BaseLoadError v-if="!isLoadingLogs && loadErrorLogs" @retry="fetchAccessLogs" />
    <el-table v-else :data="accessLogs" style="width: 100%">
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
              row.status === 'active'
                ? 'success'
                : row.status === 'pending'
                  ? 'warning'
                  : row.status === 'revoked'
                    ? 'danger'
                    : 'info'
            "
            size="small"
            effect="light"
            round
          >
            {{
              row.status === 'active'
                ? '已開通'
                : row.status === 'pending'
                  ? '待審核'
                  : row.status === 'revoked'
                    ? '已撤銷'
                    : '已拒絕'
            }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="申請時間" width="120">
        <template #default="{ row }">
          <span class="text-xs text-gray-500">{{ row.created_at ? toTpeCalendarDateYmd(row.created_at) : '' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="120" align="right">
        <template #default="{ row }">
          <div class="flex items-center justify-end gap-1">
            <button
              v-if="row.status !== 'active'"
              type="button"
              :disabled="isSavingAccess"
              @click="grantModule(row.user_id, row.module_code)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-green-500 transition-colors"
              :title="grantTitle(row.status)"
              :aria-label="`${grantTitle(row.status)} ${row.username || row.email} 的 ${row.module_name}`"
            >
              <el-icon><i-ep-check /></el-icon>
            </button>
            <button
              v-if="canRevoke(row.status)"
              type="button"
              :disabled="isSavingAccess"
              @click="revokeModule(row.user_id, row.module_code, row.status)"
              class="p-1.5 rounded-lg text-gray-400 hover:text-red-500 transition-colors"
              :title="revokeTitle(row.status)"
              :aria-label="`${revokeTitle(row.status)} ${row.username || row.email} 的 ${row.module_name}`"
            >
              <el-icon><i-ep-close /></el-icon>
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
