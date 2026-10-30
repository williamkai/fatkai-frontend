<script setup lang="ts">
import ChatMessageInput from '../components/ChatMessageInput.vue'
import ChatMessageItem from '../components/ChatMessageItem.vue'
import ChatRoomMemberPanel from '../components/ChatRoomMemberPanel.vue'
import ChatRoomPasswordDialog from '../components/ChatRoomPasswordDialog.vue'
import EditRoomDialog from '../components/EditRoomDialog.vue'
import { useChatRoom } from '../composables/useChatRoom'
import { CHAT_DISPLAY_NAME_MAX_LENGTH } from '../constants'
import type { ChatRoomUpdate } from '../types'

const route = useRoute()
const router = useRouter()
const roomId = Number(route.params.roomId)

const {
  isLoadingRoom,
  isLoadingMessages,
  isLoadingOlder,
  isSettingName,
  isLoadingMembers,
  isLoadingMoreMembers,
  isSubmittingEdit,
  isUpdatingRoom,
  isDeletingRoom,
  isRoomMissing,
  room,
  messages,
  members,
  membersTotal,
  hasMoreMembers,
  hasMoreHistory,
  connectionState,
  newMessageTick,
  startConnecting,
  loadOlderMessages,
  loadMoreMembers,
  sendMessage,
  updateMessage,
  deleteMessage,
  updateRoom,
  deleteRoom,
  setDisplayName,
  kickMember,
  unbanMember,
  isOwnMessage,
  canEditMessage,
  canDeleteMessage,
  canManageRoom,
} = useChatRoom(roomId)

const passwordDialogVisible = ref(false)
const editRoomDialogVisible = ref(false)
const nameInput = ref('')
const isEditingName = ref(false)
const messageListRef = ref<HTMLElement | null>(null)
const messageInputRef = ref<InstanceType<typeof ChatMessageInput> | null>(null)

// 送出被拒絕、逾時或連線中斷時，把那次的內容放回輸入框
const handleSend = (content: string): boolean =>
  sendMessage(content, (failed) => messageInputRef.value?.restore(failed))

const goBack = (): void => {
  void router.push({ name: 'ChatRoomList' })
}

// 操作時發現聊天室已被刪除：導回聊天室列表
watch(isRoomMissing, (missing) => {
  if (missing) goBack()
})

// 非公開聊天室需要密碼時自動彈出對話框；密碼錯誤重試也會回到 'password_required' 而再次打開
watch(connectionState, (state) => {
  if (state === 'password_required') passwordDialogVisible.value = true
})

const submitPassword = (password: string): void => {
  passwordDialogVisible.value = false
  void startConnecting(password)
}

const submitRoomUpdate = async (payload: ChatRoomUpdate): Promise<void> => {
  const ok = await updateRoom(payload)
  if (ok) editRoomDialogVisible.value = false
}

// 刪除成功後沿用既有的 goBack()（跟 WS onclose code 1001「房間已被刪除」畫面上的返回按鈕同一條路徑），
// 不另外重複導頁邏輯
const submitRoomDelete = async (): Promise<void> => {
  const ok = await deleteRoom()
  if (ok) {
    editRoomDialogVisible.value = false
    goBack()
  }
}

const startEditName = (): void => {
  nameInput.value = room.value?.my_display_name ?? ''
  isEditingName.value = true
}

const cancelEditName = (): void => {
  isEditingName.value = false
  nameInput.value = ''
}

const submitDisplayName = async (): Promise<void> => {
  const ok = await setDisplayName(nameInput.value)
  if (ok) {
    nameInput.value = ''
    isEditingName.value = false
  }
}

const scrollToBottom = (): void => {
  nextTick(() => {
    if (messageListRef.value) {
      messageListRef.value.scrollTop = messageListRef.value.scrollHeight
    }
  })
}

// 只在收到即時新訊息／初次載入歷史訊息時捲到底，跟 loadOlderMessages() 的陣列變動完全分開判斷
watch(newMessageTick, () => scrollToBottom())

const handleScroll = async (): Promise<void> => {
  const el = messageListRef.value
  if (!el || el.scrollTop > 60 || isLoadingOlder.value || !hasMoreHistory.value) return
  const prevHeight = el.scrollHeight
  await loadOlderMessages()
  nextTick(() => {
    if (el) el.scrollTop = el.scrollHeight - prevHeight
  })
}
</script>

<template>
  <div class="max-w-3xl mx-auto pb-24 lg:pb-12">
    <button
      type="button"
      class="mb-6 flex items-center text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
      @click="goBack"
    >
      <el-icon class="mr-1"><i-ep-back /></el-icon>
      返回聊天室列表
    </button>

    <BaseLoading :active="isLoadingRoom" />

    <template v-if="room">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h1 class="text-xl font-bold text-gray-900 dark:text-white">{{ room.name }}</h1>
          <p class="text-xs text-gray-400 mt-1">
            {{ room.online_count }} 人在線 · 累計 {{ room.member_count }} 位成員
          </p>
        </div>
        <el-button v-if="canManageRoom" size="small" @click="editRoomDialogVisible = true">
          編輯房間
        </el-button>
      </div>

      <!-- 已被移出此聊天室，無法再次加入 -->
      <div
        v-if="connectionState === 'banned'"
        class="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-6 text-center space-y-3"
      >
        <p class="text-sm text-gray-500 dark:text-gray-400">您已被移出此聊天室，無法再次加入。</p>
        <el-button @click="goBack">返回聊天室列表</el-button>
      </div>

      <!-- 需要密碼才能進入：實際輸入走 ChatRoomPasswordDialog 彈窗，這裡只是背景占位 -->
      <div
        v-else-if="connectionState === 'password_required'"
        class="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-6 text-center space-y-3"
      >
        <p class="text-sm text-gray-500 dark:text-gray-400">
          這是非公開聊天室，請輸入密碼才能進入。
        </p>
        <el-button type="primary" @click="passwordDialogVisible = true">輸入密碼</el-button>
      </div>

      <!-- 尚在建立連線／初次進場前：避免任何未涵蓋到的中繼狀態直接落到下面的聊天主畫面 -->
      <div
        v-else-if="connectionState !== 'open' && connectionState !== 'reconnecting'"
        class="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 p-6 text-center space-y-3"
      >
        <template v-if="connectionState === 'connecting' || connectionState === 'idle'">
          <BaseLoading active />
        </template>
        <template v-else>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            已中斷連線，請重新整理頁面再試一次。
          </p>
          <el-button @click="goBack">返回聊天室列表</el-button>
        </template>
      </div>

      <!-- 聊天主畫面：連線成功或重連中顯示；重連時保持掛載，輸入框草稿與未確認訊息才不會遺失 -->
      <template v-else>
        <div
          v-if="connectionState === 'reconnecting'"
          class="mb-3 rounded-lg bg-amber-50 px-4 py-2 text-center text-sm text-amber-700 dark:bg-amber-900/20 dark:text-amber-300"
          role="status"
        >
          連線中斷，正在重新連線…
        </div>
        <ChatRoomMemberPanel
          :members="members"
          :is-loading="isLoadingMembers"
          :total="membersTotal"
          :has-more="hasMoreMembers"
          :is-loading-more="isLoadingMoreMembers"
          :is-owner="canManageRoom"
          :online-user-ids="room.online_user_ids"
          @kick="kickMember"
          @unban="unbanMember"
          @load-more="loadMoreMembers"
        />

        <div
          class="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800"
        >
          <div
            ref="messageListRef"
            class="relative h-[60vh] overflow-y-auto p-4 space-y-3 custom-scrollbar"
            @scroll="handleScroll"
          >
            <BaseLoading :active="isLoadingMessages" />

            <div v-if="isLoadingOlder" class="text-center text-xs text-gray-400 py-2">
              載入更多訊息中...
            </div>

            <BaseEmptyState
              v-if="!isLoadingMessages && connectionState === 'open' && messages.length === 0"
              title="還沒有訊息"
              description="傳送第一則訊息開始聊天"
            />

            <ChatMessageItem
              v-for="message in messages"
              :key="message.id"
              :message="message"
              :is-own="isOwnMessage(message)"
              :can-edit="canEditMessage(message)"
              :can-delete="canDeleteMessage(message)"
              :is-submitting="isSubmittingEdit"
              :submit-update="(content) => updateMessage(message.id, content)"
              @delete="() => deleteMessage(message.id)"
            />
          </div>

          <div class="border-t border-gray-100 dark:border-zinc-800 p-4">
            <div v-if="!room.my_display_name || isEditingName" class="space-y-2">
              <p class="text-xs text-gray-400">
                {{
                  room.my_display_name
                    ? '修改在這個聊天室的顯示名稱'
                    : '請先設定在這個聊天室的顯示名稱才能發言'
                }}
              </p>
              <div class="flex gap-2">
                <el-input
                  v-model="nameInput"
                  placeholder="輸入暱稱"
                  :maxlength="CHAT_DISPLAY_NAME_MAX_LENGTH"
                  :disabled="isSettingName"
                  @keydown.enter="submitDisplayName"
                />
                <el-button type="primary" :loading="isSettingName" @click="submitDisplayName">
                  設定
                </el-button>
                <el-button
                  v-if="room.my_display_name"
                  :disabled="isSettingName"
                  @click="cancelEditName"
                >
                  取消
                </el-button>
              </div>
            </div>
            <template v-else>
              <div class="flex items-center justify-between mb-2 text-xs text-gray-400">
                <span>
                  你的暱稱：
                  <span class="font-bold text-gray-600 dark:text-gray-300">{{
                    room.my_display_name
                  }}</span>
                </span>
                <button
                  type="button"
                  class="text-indigo-500 hover:text-indigo-600"
                  @click="startEditName"
                >
                  修改
                </button>
              </div>
              <ChatMessageInput
                ref="messageInputRef"
                :disabled="connectionState !== 'open'"
                :on-submit="handleSend"
              />
            </template>
          </div>
        </div>
      </template>

      <ChatRoomPasswordDialog v-model="passwordDialogVisible" @submit="submitPassword" />
      <EditRoomDialog
        v-if="canManageRoom"
        v-model="editRoomDialogVisible"
        :current-name="room.name"
        :is-public="room.is_public"
        :is-submitting="isUpdatingRoom"
        :is-deleting="isDeletingRoom"
        @submit="submitRoomUpdate"
        @delete="submitRoomDelete"
      />
    </template>
  </div>
</template>
