/** 聊天室列表：標準分頁列表（member_count/online_count 由後端算好），額外多一個建房動作。 */
import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useBaseList, type UseBaseListReturn } from '@/composables/useBaseList'

import { chatRoomAPI } from '../api'
import { CHAT_ROOM_PAGE_SIZE } from '../constants'
import type { ChatRoomCreate, ChatRoomListItemRead, ChatRoomListParams } from '../types'

export interface UseChatRoomListReturn extends UseBaseListReturn<
  ChatRoomListItemRead,
  ChatRoomListParams
> {
  isCreating: Ref<boolean>
  createRoom: (data: ChatRoomCreate) => Promise<boolean>
}

export function useChatRoomList(): UseChatRoomListReturn {
  const base = useBaseList(chatRoomAPI, {
    page: 1,
    per_page: CHAT_ROOM_PAGE_SIZE,
  } satisfies ChatRoomListParams)

  const isCreating = ref(false)

  const createRoom = async (data: ChatRoomCreate): Promise<boolean> => {
    isCreating.value = true
    try {
      const res = await chatRoomAPI.create(data)
      if (!res.result) {
        ElMessage.error(res.message || '建立聊天室失敗')
        return false
      }
      ElMessage.success('聊天室建立成功')
      await base.fetchData()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '建立聊天室失敗')
      return false
    } finally {
      isCreating.value = false
    }
  }

  onMounted(() => {
    void base.fetchData()
  })

  return {
    ...base,
    isCreating,
    createRoom,
  }
}
