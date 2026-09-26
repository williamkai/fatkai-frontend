<script setup lang="ts">
const {
  selectedDate,
  currentChartRange,
  sortedChartItems,
  latestItem,
  isLatestLoading,
  historyLoading,
  isRangeIncomplete,
  isDialogVisible,
  editingItem,
  isFormSubmitting,
  isOnline,
  isSyncEnabled,
  isSyncing,
  pendingCount,
  profileSnapshot,
  shouldUseOnlinePath,
  isEditingNeverSynced,
  handleChartRangeChange,
  openDialog,
  handleSubmit,
  handleDelete,
  syncNow,
  retryBlocked,
} = useBodyMetricPage()

const historyEntries = computed(() => sortedChartItems.value.slice().reverse())
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="體態紀錄"
      subtitle="用數據記錄自己的改變"
      icon="/images/body-metric/obesity.png"
      theme="green"
      layout="center"
    />

    <BodyMetricSummary v-model="selectedDate" :current="latestItem" :loading="isLatestLoading" />

    <BodyMetricHistoryBoard
      :entries="historyEntries"
      :loading="historyLoading"
      :current-chart-range="currentChartRange"
      :is-range-incomplete="isRangeIncomplete"
      :is-online="isOnline"
      :is-sync-enabled="isSyncEnabled"
      :is-syncing="isSyncing"
      :pending-count="pendingCount"
      @range-change="handleChartRangeChange"
      @create="openDialog()"
      @edit="openDialog"
      @delete="handleDelete"
      @retry-blocked="retryBlocked"
      @sync-now="syncNow"
    />

    <BodyMetricFormDialog
      v-model="isDialogVisible"
      :edit-data="editingItem"
      :default-date="selectedDate"
      :loading="isFormSubmitting"
      :is-online="isOnline"
      :is-sync-enabled="isSyncEnabled"
      :profile-snapshot="profileSnapshot"
      :latest-item="latestItem"
      :should-use-online-path="shouldUseOnlinePath"
      :is-never-synced="isEditingNeverSynced"
      @submit="handleSubmit"
    />
    <button type="button" aria-label="新增體態紀錄" @click="openDialog()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
