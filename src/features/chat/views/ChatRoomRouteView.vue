<script setup lang="ts">
import { parseResourceRouteId } from '@/core/utils/routeId'
import ChatRoomView from './ChatRoomView.vue'

const route = useRoute()
const resourceId = computed(() => parseResourceRouteId(route.params.roomId))
</script>

<template>
  <ChatRoomView v-if="resourceId !== null" :key="resourceId" />
  <BaseEmptyState v-else title="聊天室網址無效" description="請回到列表選擇有效的聊天室。" />
</template>
