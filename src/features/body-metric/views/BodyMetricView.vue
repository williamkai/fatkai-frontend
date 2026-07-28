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
  handleChartRangeChange,
  openDialog,
  handleSubmit,
  handleDelete,
} = useBodyMetricPage()
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="身體數據"
      subtitle="用數據記錄自己的改變"
      icon="/images/body-metric/obesity.png"
      theme="green"
      layout="center"
    />

    <BodyMetricSummary v-model="selectedDate" :current="latestItem" :loading="isLatestLoading" />

    <BodyMetricHistoryBoard
      :items="sortedChartItems.slice().reverse()"
      :loading="historyLoading"
      :current-chart-range="currentChartRange"
      :is-range-incomplete="isRangeIncomplete"
      @range-change="handleChartRangeChange"
      @create="openDialog()"
      @edit="openDialog"
      @delete="handleDelete"
    />

    <BodyMetricFormDialog
      v-model="isDialogVisible"
      :edit-data="editingItem"
      :default-date="selectedDate"
      :loading="isFormSubmitting"
      @submit="handleSubmit"
    />
    <button type="button" aria-label="新增身體數據" @click="openDialog()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
