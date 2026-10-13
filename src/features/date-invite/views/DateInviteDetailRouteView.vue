<script setup lang="ts">
import { parseResourceRouteId } from '@/core/utils/routeId'
import DateInviteDetailView from './DateInviteDetailView.vue'

const route = useRoute()
const resourceId = computed(() => parseResourceRouteId(route.params.id))
</script>

<template>
  <DateInviteDetailView v-if="resourceId !== null" :key="resourceId" />
  <BaseEmptyState v-else title="邀請網址無效" description="請回到列表選擇有效的邀請。" />
</template>
