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
  fetchData,
  changePage,
  createInvitation,
  copyLink,
  dismissLink,
  revokeInvitation,
} = useCoachInvitations()

const formatDate = (iso: string): string => iso.slice(0, 10)

const showCreate = ref(false)
const openCreate = (): void => {
  showCreate.value = true
}
const returnToList = (): void => {
  dismissLink()
  showCreate.value = false
}
const handleCreate = async (): Promise<void> => {
  if (await createInvitation()) showCreate.value = false
}
</script>

<template>
  <div class="coaching-panel" data-test="coach-invitation-panel">
    <div v-if="!showCreate && !createdLink" class="relative min-h-40 space-y-4">
      <div>
        <div class="flex items-center justify-between gap-3">
          <h3 class="font-bold dark:text-white">邀請學員</h3>
          <el-button
            circle
            size="small"
            :disabled="isLoading"
            aria-label="重新整理學員邀請"
            title="重新整理"
            @click="fetchData"
          >
            <el-icon :class="{ 'animate-spin': isLoading }"><i-ep-refresh /></el-icon>
          </el-button>
        </div>
        <p class="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
          每個連結只能使用一次、7 天內有效；學員開啟並同意後，即可建立指導關係。
        </p>
      </div>

      <div v-if="list.length > 0" class="grid gap-4 sm:grid-cols-2" v-loading="isLoading">
        <BaseCard v-for="item in list" :key="item.id" data-test="invitation-row" class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h4 class="font-bold dark:text-white">學員邀請 #{{ item.id }}</h4>
            <el-tag size="small" :type="INVITATION_STATUS_TAG_TYPE[item.status]">{{
              INVITATION_STATUS_LABEL[item.status]
            }}</el-tag>
          </div>
          <div class="space-y-1 text-xs text-gray-500 dark:text-gray-400">
            <p>建立日期 {{ formatDate(item.created_at) }}</p>
            <p>有效期限 {{ formatDate(item.expires_at) }}</p>
            <p v-if="item.accepted_at">接受日期 {{ formatDate(item.accepted_at) }}</p>
          </div>
          <div class="flex justify-end">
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
        </BaseCard>
      </div>
      <BaseEmptyState
        v-else-if="!isLoading"
        title="還沒有發出過邀請"
        description="建立邀請連結，分享給想指導的學員"
        action-label="立即建立"
        @action="openCreate"
      />
      <BaseLoading :active="isLoading && list.length === 0" text="讀取邀請中..." theme="orange" />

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
      <button type="button" aria-label="建立學員邀請" class="app-fab-glass" @click="openCreate">
        <el-icon><i-ep-plus /></el-icon>
      </button>
    </div>

    <div v-else-if="showCreate" class="space-y-4" data-test="invitation-create-page">
      <el-button link :disabled="isCreating" @click="returnToList">
        <el-icon class="mr-1"><i-ep-arrow-left /></el-icon>返回邀請列表
      </el-button>
      <BaseCard class="space-y-5">
        <div class="flex items-center gap-3">
          <div
            class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"
          >
            <el-icon><i-ep-link /></el-icon>
          </div>
          <div>
            <h3 class="text-lg font-bold dark:text-white">建立學員邀請</h3>
            <p class="mt-1 text-xs text-gray-500 dark:text-zinc-400">
              分享連結，讓學員加入你的指導名單
            </p>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-2xl bg-gray-50 p-4 text-center dark:bg-zinc-800">
            <p class="text-xs text-gray-500 dark:text-zinc-400">有效期限</p>
            <p class="mt-1 font-bold dark:text-white">7 天</p>
          </div>
          <div class="rounded-2xl bg-gray-50 p-4 text-center dark:bg-zinc-800">
            <p class="text-xs text-gray-500 dark:text-zinc-400">使用次數</p>
            <p class="mt-1 font-bold dark:text-white">1 位學員</p>
          </div>
        </div>
        <ol class="space-y-3 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          <li>1. 建立連結後，複製並傳給學員。</li>
          <li>2. 學員登入後，閱讀邀請內容並同意。</li>
          <li>3. 接受後會出現在「學員名單」，即可開始安排課表。</li>
        </ol>
        <p
          class="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
        >
          每個連結只能接受一次，請直接分享給要邀請的學員。
        </p>
        <el-button
          type="primary"
          round
          class="w-full"
          data-test="invitation-create"
          :loading="isCreating"
          @click="handleCreate"
          >建立邀請連結</el-button
        >
      </BaseCard>
    </div>

    <BaseCard v-else class="space-y-5" data-test="invitation-share-page">
      <div class="flex items-center gap-3">
        <div
          class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-green-50 text-2xl text-green-600 dark:bg-green-950"
        >
          <el-icon><i-ep-circle-check /></el-icon>
        </div>
        <div>
          <h3 class="text-lg font-bold dark:text-white">邀請已建立</h3>
          <p class="mt-1 text-xs text-gray-500 dark:text-zinc-400">複製連結並分享給學員</p>
        </div>
      </div>
      <div class="space-y-2">
        <label
          for="coaching-invitation-link"
          class="text-xs font-bold text-gray-500 dark:text-zinc-400"
          >學員邀請連結</label
        ><el-input
          id="coaching-invitation-link"
          :model-value="createdLink ?? ''"
          readonly
          data-test="invitation-link"
        />
      </div>
      <p
        class="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
      >
        連結只會顯示這一次，返回列表後無法再取得。請先複製保存；遺失時可撤銷後重新建立。
      </p>
      <div class="flex flex-col gap-3 sm:flex-row">
        <el-button type="primary" round class="flex-1" data-test="invitation-copy" @click="copyLink"
          ><el-icon class="mr-1"><i-ep-copy-document /></el-icon>複製連結</el-button
        >
        <el-button round class="m-0! flex-1" data-test="invitation-done" @click="returnToList"
          >完成，返回列表</el-button
        >
      </div>
    </BaseCard>
  </div>
</template>

<style src="../styles/coaching.css"></style>
