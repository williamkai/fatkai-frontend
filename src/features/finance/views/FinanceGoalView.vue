<script setup lang="ts">
const {
  list,
  goalsForBinding,
  accounts,
  isLoading,
  loadError,
  fetchData,
  showDialog,
  editingItem,
  isSubmitting,
  archivingGoalId,
  openCreate,
  openEdit,
  handleSubmit,
  handleDelete,
  handleArchive,
  statusFilterOptions,
  selectedStatus,
  totalProgress,
} = useFinanceGoalPageFlow()
</script>

<template>
  <div class="space-y-6">
    <!-- 狀態篩選 -->
    <div class="flex justify-center gap-2 flex-wrap">
      <button
        v-for="opt in statusFilterOptions"
        :key="opt.value"
        type="button"
        class="px-4 py-1.5 rounded-full text-sm font-semibold transition-all duration-200"
        :class="
          selectedStatus === opt.value
            ? 'bg-green-600 text-white shadow-md shadow-green-500/20'
            : 'bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200 dark:border-zinc-700 hover:border-green-400'
        "
        @click="selectedStatus = opt.value"
      >
        {{ opt.label }}
      </button>
    </div>

    <!-- 進度摘要 -->
    <div
      v-if="list.length > 0"
      :class="{ 'opacity-40 pointer-events-none': isLoading }"
      class="grid grid-cols-2 gap-4 transition-opacity duration-200"
    >
      <BaseCard :hoverable="false" class="!p-4 text-center">
        <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">目標數量</p>
        <p class="text-2xl font-black text-gray-800 dark:text-zinc-100">{{ list.length }}</p>
      </BaseCard>
      <BaseCard :hoverable="false" class="!p-4 text-center">
        <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">平均達成率</p>
        <p class="text-2xl font-black text-green-600 dark:text-green-400">{{ totalProgress }}%</p>
      </BaseCard>
    </div>

    <BaseCard
      v-if="selectedStatus === 'completed' && !isLoading"
      :hoverable="false"
      class="!p-4 text-sm text-gray-600 dark:text-zinc-300"
    >
      已達標目標可選擇繼續累積，或調高目標金額；若準備開始花費且不再追蹤進度，請按「結束封存」。
    </BaseCard>

    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入目標中..." theme="green" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        icon="🎯"
        title="尚未設定儲蓄目標"
        description="設定一個目標，讓存錢變得更有動力"
        action-label="建立第一個目標"
        @action="openCreate"
      />

      <div
        v-else
        :class="{ 'opacity-40 pointer-events-none': isLoading }"
        class="transition-opacity duration-200"
      >
        <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <li v-for="goal in list" :key="goal.id">
            <GoalCard
              :goal="goal"
              :archiving="archivingGoalId === goal.id"
              @edit="openEdit"
              @delete="handleDelete"
              @archive="handleArchive"
            />
          </li>
        </ul>
      </div>
    </div>

    <GoalFormDialog
      v-model="showDialog"
      :edit-data="editingItem"
      :accounts="accounts"
      :goals="goalsForBinding"
      :loading="isSubmitting"
      @submit="handleSubmit"
    />

    <button type="button" aria-label="新增儲蓄目標" class="app-fab-glass" @click="openCreate">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
