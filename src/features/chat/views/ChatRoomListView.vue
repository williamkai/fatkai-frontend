<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import ChatRoomCard from '../components/ChatRoomCard.vue'
import ChatRoomPasswordDialog from '../components/ChatRoomPasswordDialog.vue'
import CreateRoomDialog from '../components/CreateRoomDialog.vue'
import { setPendingRoomPassword } from '../composables/pendingRoomPassword'
import { useChatRoomList } from '../composables/useChatRoomList'
import type { ChatRoomCreate, ChatRoomListItemRead } from '../types'

const router = useRouter()
const authStore = useAuthStore()
const {
  isLoading,
  loadError,
  fetchData,
  list,
  total,
  queryParams,
  isCreating,
  createRoom,
  changePage,
} = useChatRoomList()

/** 只擋「建立聊天室」這個動作；瀏覽/加入既有聊天室不受影響，見 config/modules.ts 的 MODULE_PAGE_DEPENDENCY_HINTS 說明 */
const canCreateRoom = computed(() => authStore.hasModule(SystemModuleCode.CHAT))

const showCreateDialog = ref(false)
const showPasswordDialog = ref(false)
const pendingRoom = ref<ChatRoomListItemRead | null>(null)

const enterRoom = (roomId: number): void => {
  void router.push({ name: 'ChatRoomDetail', params: { roomId } })
}

// 公開房間直接進房；非公開房間先在列表頁問密碼，避免轉頁後才發現要輸入密碼
const goToRoom = (room: ChatRoomListItemRead): void => {
  if (room.is_public) {
    enterRoom(room.id)
    return
  }
  pendingRoom.value = room
  showPasswordDialog.value = true
}

const handlePasswordSubmit = (password: string): void => {
  if (!pendingRoom.value) return
  setPendingRoomPassword(pendingRoom.value.id, password)
  enterRoom(pendingRoom.value.id)
  showPasswordDialog.value = false
  pendingRoom.value = null
}

const handleCreate = async (payload: ChatRoomCreate): Promise<void> => {
  const ok = await createRoom(payload)
  if (ok) showCreateDialog.value = false
}
</script>

<template>
  <div class="space-y-6 pb-10">
    <BasePageHeader
      title="聊天室"
      icon="/images/chat/chat.png"
      subtitle="即時跟其他人聊天"
      theme="purple"
      layout="center"
    />

    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0 && canCreateRoom"
        title="還沒有任何聊天室"
        description="點擊右下角按鈕建立第一個聊天室"
        action-label="建立聊天室"
        @action="showCreateDialog = true"
      />

      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        icon="🔒"
        title="還沒有任何聊天室"
        description="尚未開通「聊天室建立」權限，無法建立聊天室；可在帳戶設定申請此模組。"
      />

      <ul v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <li v-for="room in list" :key="room.id">
          <ChatRoomCard :room="room" @click="goToRoom(room)" />
        </li>
      </ul>

      <div class="mt-10 flex justify-center">
        <BasePagination
          :total="total"
          :page-size="queryParams.per_page || 12"
          v-model:current-page="queryParams.page!"
          @change="changePage"
        />
      </div>
    </div>

    <button
      v-if="canCreateRoom"
      type="button"
      aria-label="建立聊天室"
      class="app-fab-glass"
      @click="showCreateDialog = true"
    >
      <el-icon><i-ep-plus /></el-icon>
    </button>

    <CreateRoomDialog
      v-model="showCreateDialog"
      :is-submitting="isCreating"
      @submit="handleCreate"
    />

    <ChatRoomPasswordDialog v-model="showPasswordDialog" @submit="handlePasswordSubmit" />
  </div>
</template>
