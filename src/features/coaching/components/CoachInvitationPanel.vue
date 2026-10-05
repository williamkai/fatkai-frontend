<script setup lang="ts">
import { INVITATION_STATUS_LABEL, INVITATION_STATUS_TAG_TYPE } from '../constants'
import { useCoachInvitations } from '../composables/useCoachInvitations'

const {
  isLoading,
  isCreating,
  list,
  total,
  queryParams,
  createdLink,
  changePage,
  createInvitation,
  copyLink,
  dismissLink,
  revokeInvitation,
} = useCoachInvitations()

const formatDate = (iso: string): string => iso.slice(0, 10)

const linkDialogVisible = computed({
  get: () => createdLink.value !== null,
  set: (open) => {
    if (!open) dismissLink()
  },
})
</script>

<template>
  <BaseCard data-test="coach-invitation-panel">
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <div>
          <p class="font-bold dark:text-white">邀請學員</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            每個連結只能使用一次、7 天內有效；誰先開啟並同意，就成為你的學員。
          </p>
        </div>
        <el-button
          type="primary"
          round
          size="small"
          data-test="invitation-create"
          :loading="isCreating"
          @click="createInvitation"
        >
          產生連結
        </el-button>
      </div>

      <div v-if="list.length > 0" class="space-y-2" v-loading="isLoading">
        <div
          v-for="item in list"
          :key="item.id"
          data-test="invitation-row"
          class="flex items-center justify-between gap-2 text-sm"
        >
          <div class="min-w-0">
            <el-tag size="small" :type="INVITATION_STATUS_TAG_TYPE[item.status]">
              {{ INVITATION_STATUS_LABEL[item.status] }}
            </el-tag>
            <span class="ml-2 text-xs text-gray-500 dark:text-gray-400">
              {{ formatDate(item.created_at) }} 建立，{{ formatDate(item.expires_at) }} 到期
            </span>
          </div>
          <el-button
            v-if="item.status === 'pending'"
            size="small"
            link
            type="danger"
            data-test="invitation-revoke"
            @click="revokeInvitation(item)"
          >
            撤銷
          </el-button>
        </div>
      </div>
      <p v-else-if="!isLoading" class="text-xs text-gray-400">還沒有發出過邀請</p>

      <div v-if="total > (queryParams.per_page ?? 10)" class="flex justify-center">
        <el-pagination
          layout="prev, pager, next"
          small
          background
          :total="total"
          :page-size="queryParams.per_page"
          :current-page="queryParams.page"
          @current-change="changePage"
        />
      </div>
    </div>

    <el-dialog v-model="linkDialogVisible" title="邀請連結已建立" width="90%" class="max-w-md">
      <div class="space-y-3">
        <p class="text-sm text-orange-600 dark:text-orange-400">
          這個連結只會顯示這一次，關閉後無法再取得；遺失請撤銷後重新建立。
        </p>
        <el-input :model-value="createdLink ?? ''" readonly data-test="invitation-link" />
      </div>
      <template #footer>
        <el-button round @click="dismissLink">關閉</el-button>
        <el-button type="primary" round data-test="invitation-copy" @click="copyLink">
          複製連結
        </el-button>
      </template>
    </el-dialog>
  </BaseCard>
</template>
