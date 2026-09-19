<script setup lang="ts">
import DateInvitePageTabs, { type DateInviteTab } from '../components/DateInvitePageTabs.vue'
import DateInviteListView from './DateInviteListView.vue'
import DateLocationListView from './DateLocationListView.vue'

const activeTab = ref<DateInviteTab>('invites')
</script>

<template>
  <div class="space-y-6 pb-10">
    <BasePageHeader
      title="約會邀請"
      subtitle="建立邀約，讓對方選時間地點"
      icon="/images/date/date.png"
      theme="indigo"
      layout="center"
    />

    <DateInvitePageTabs v-model="activeTab" />

    <DateInviteListView v-if="activeTab === 'invites'" />
    <DateLocationListView v-else-if="activeTab === 'locations'" />
  </div>
</template>
