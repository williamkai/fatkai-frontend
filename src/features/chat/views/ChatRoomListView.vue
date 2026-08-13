<script setup lang="ts">
import ChatRoomCard from '../components/ChatRoomCard.vue'
import CreateRoomDialog from '../components/CreateRoomDialog.vue'
import { useChatRoomList } from '../composables/useChatRoomList'
import type { ChatRoomCreate } from '../types'

const router = useRouter()
const { isLoading, list, total, queryParams, isCreating, createRoom, changePage } = useChatRoomList()

const showCreateDialog = ref(false)

const goToRoom = (roomId: number): void => {
  void router.push({ name: 'ChatRoomDetail', params: { roomId } })
}

const handleCreate = async (payload: ChatRoomCreate): Promise<void> => {
  const ok = await createRoom(payload)
  if (ok) showCreateDialog.value = false
}
</script>

<template>
  <div class="space-y-6 pb-10">
    <BasePageHeader title="聊天室" subtitle="即時跟其他人聊天" theme="purple" layout="center" />

    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
        title="還沒有任何聊天室"
        description="點擊右下角按鈕建立第一個聊天室"
        action-label="建立聊天室"
        @action="showCreateDialog = true"
      />

      <ul v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <li v-for="room in list" :key="room.id">
          <ChatRoomCard :room="room" @click="goToRoom(room.id)" />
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
  </div>
</template>
