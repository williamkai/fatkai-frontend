<script setup lang="ts">
import type { ChatRoomMemberRead } from '../types'

const props = withDefaults(
  defineProps<{
    members: ChatRoomMemberRead[]
    isLoading: boolean
    isOwner: boolean
    /** 後端回傳的成員總數（房主含已封鎖；一般成員不含） */
    total: number
    hasMore: boolean
    isLoadingMore: boolean
    onlineUserIds?: number[]
  }>(),
  { onlineUserIds: () => [] },
)

const emit = defineEmits<{
  (e: 'kick', userId: number): void
  (e: 'unban', userId: number): void
  (e: 'load-more'): void
}>()

const authStore = useAuthStore()
const expanded = ref(true)

const activeMembers = computed(() => props.members.filter((member) => !member.is_banned))
const bannedMembers = computed(() => props.members.filter((member) => member.is_banned))
// 一般成員的 total 就是未封鎖人數；房主的 total 含已封鎖，尚有下一頁時只能確定已載入的下限
const memberCountLabel = computed(() => {
  if (!props.hasMore) return String(activeMembers.value.length)
  return props.isOwner ? `${activeMembers.value.length}+` : String(props.total)
})
const onlineUserIdSet = computed(() => new Set(props.onlineUserIds))

const canManage = (member: ChatRoomMemberRead): boolean =>
  props.isOwner && !member.is_owner && member.user_id !== authStore.user?.id

const isOnline = (member: ChatRoomMemberRead): boolean => onlineUserIdSet.value.has(member.user_id)

const avatarLabel = (member: ChatRoomMemberRead): string => (member.display_name ?? '?').charAt(0)
</script>

<template>
  <BaseCard no-padding class="mb-4">
    <button
      type="button"
      class="w-full flex items-center justify-between p-4 text-left"
      :aria-expanded="expanded"
      aria-controls="chat-member-list"
      @click="expanded = !expanded"
    >
      <span class="text-sm font-bold text-gray-900 dark:text-white">
        成員（{{ memberCountLabel }}）
      </span>
      <el-icon class="text-gray-400 transition-transform" :class="{ 'rotate-180': expanded }">
        <i-ep-arrow-down />
      </el-icon>
    </button>

    <div
      v-if="expanded"
      id="chat-member-list"
      class="relative border-t border-gray-100 dark:border-zinc-800 max-h-72 overflow-y-auto custom-scrollbar"
    >
      <BaseLoading :active="isLoading" />

      <template v-if="!isLoading">
        <p v-if="activeMembers.length === 0" class="px-4 py-6 text-center text-xs text-gray-400">
          目前沒有成員
        </p>
        <ul v-else class="divide-y divide-gray-100 dark:divide-zinc-800">
          <li v-for="member in activeMembers" :key="member.user_id">
            <BaseListItem>
              <template #prefix>
                <div class="relative w-8 h-8">
                  <div
                    class="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-xs font-bold text-indigo-600 dark:text-indigo-300"
                  >
                    {{ avatarLabel(member) }}
                  </div>
                  <span
                    v-if="isOnline(member)"
                    class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-900"
                    aria-label="在線"
                  />
                </div>
              </template>
              <div class="flex items-center gap-2">
                <span class="text-sm text-gray-900 dark:text-white">
                  {{ member.display_name ?? '尚未設定暱稱' }}
                </span>
                <span
                  v-if="member.is_owner"
                  class="text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
                >
                  房主
                </span>
              </div>
              <template v-if="canManage(member)" #suffix>
                <button
                  type="button"
                  class="text-xs text-gray-400 hover:text-red-500"
                  :aria-label="`封鎖 ${member.display_name ?? '此成員'}（對方無法再加入，可隨時解除封鎖）`"
                  @click="emit('kick', member.user_id)"
                >
                  封鎖
                </button>
              </template>
            </BaseListItem>
          </li>
        </ul>

        <template v-if="isOwner && bannedMembers.length > 0">
          <p
            class="px-4 py-2 text-xs font-bold text-gray-400 border-t border-gray-100 dark:border-zinc-800"
          >
            已封鎖成員（{{ bannedMembers.length }}）
          </p>
          <ul class="divide-y divide-gray-100 dark:divide-zinc-800">
            <li v-for="member in bannedMembers" :key="member.user_id">
              <BaseListItem>
                <template #prefix>
                  <div
                    class="w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-700 flex items-center justify-center text-xs font-bold text-gray-400"
                  >
                    {{ avatarLabel(member) }}
                  </div>
                </template>
                <span class="text-sm text-gray-400 line-through">
                  {{ member.display_name ?? '尚未設定暱稱' }}
                </span>
                <template #suffix>
                  <button
                    type="button"
                    class="text-xs text-indigo-500 hover:text-indigo-600"
                    :aria-label="`解除 ${member.display_name ?? '此成員'} 的封鎖`"
                    @click="emit('unban', member.user_id)"
                  >
                    解除封鎖
                  </button>
                </template>
              </BaseListItem>
            </li>
          </ul>
        </template>

        <div
          v-if="hasMore"
          class="px-4 py-3 text-center border-t border-gray-100 dark:border-zinc-800"
        >
          <button
            type="button"
            class="text-xs text-indigo-500 hover:text-indigo-600 disabled:opacity-50"
            :disabled="isLoadingMore"
            @click="emit('load-more')"
          >
            {{ isLoadingMore ? '載入中…' : '載入更多' }}
          </button>
        </div>
      </template>
    </div>
  </BaseCard>
</template>
