<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { DATE_INVITE_STATUS_LABEL } from '../constants'
import { useDateInviteList } from '../composables/useDateInviteList'
import type { InviteListItem } from '../types'

const router = useRouter()
const { list, total, queryParams, isLoading, loadError, fetchData, handleDelete } =
  useDateInviteList()

function statusTagType(status: InviteListItem['status']): 'warning' | 'success' {
  return status === 'finalized' ? 'success' : 'warning'
}

function goCreate(): void {
  void router.push({ name: 'DateInviteCreate' })
}

function goDetail(id: number): void {
  void router.push({ name: 'DateInviteDetail', params: { id } })
}
</script>

<template>
  <div class="space-y-6">
    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        title="還沒有任何約會邀請"
        description="建立第一個約會邀請任務，產生連結給朋友"
        action-label="立即建立"
        @action="goCreate"
      />

      <ul v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <li v-for="invite in list" :key="invite.id">
          <BaseCard class="cursor-pointer group relative" @click="goDetail(invite.id)">
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-bold text-lg truncate">{{ invite.title }}</h3>
              <el-tag :type="statusTagType(invite.status)" size="small">
                {{ DATE_INVITE_STATUS_LABEL[invite.status] }}
              </el-tag>
            </div>
            <p class="text-sm text-gray-400 mt-2">
              {{ toTpeCalendarDateYmd(invite.available_start_at) }} ~
              {{ toTpeCalendarDateYmd(invite.available_end_at) }}
            </p>

            <BaseCardActions
              class="bottom-3 right-3"
              :show-edit="false"
              @delete="
                handleDelete(invite.id, '確定要刪除這個約會邀請嗎？受邀者的連結將立即失效。')
              "
            />
          </BaseCard>
        </li>
      </ul>

      <BasePagination
        :total="total"
        :page-size="queryParams.per_page || 20"
        v-model:current-page="queryParams.page!"
        @change="fetchData"
      />
    </div>

    <button type="button" aria-label="建立約會邀請" class="app-fab-glass" @click="goCreate">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
