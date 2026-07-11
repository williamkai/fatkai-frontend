<script setup lang="ts">
import type { CreateGoalData, GoalItem, GoalStatus, UpdateGoalData } from '../types'

const {
  list,
  goalsForBinding,
  isLoading,
  queryParams,
  fetchData,
  createGoal,
  updateGoal,
  handleDelete,
  archiveGoal,
} = useFinanceGoals({
  fetchListOnMount: true,
})
const { list: accounts } = useFinanceAccounts({ fetchListOnMount: true })

const showDialog = ref(false)
const editingItem = ref<GoalItem | null>(null)
const isSubmitting = ref(false)

const openCreate = () => {
  editingItem.value = null
  showDialog.value = true
}

const openEdit = (item: GoalItem) => {
  editingItem.value = item
  showDialog.value = true
}

const handleSubmit = async (data: CreateGoalData | UpdateGoalData, id?: number): Promise<void> => {
  isSubmitting.value = true
  try {
    let success = false
    if (id !== undefined) {
      success = await updateGoal(id, data as UpdateGoalData)
    } else {
      success = await createGoal(data as CreateGoalData)
    }
    // create／update 已內建 fetchData + fetchGoalsForBinding
    if (success) {
      showDialog.value = false
      editingItem.value = null
    }
  } finally {
    isSubmitting.value = false
  }
}

const handleArchive = async (item: GoalItem) => {
  await archiveGoal(item.id)
}

const statusFilterOptions: { label: string; value: GoalStatus | '' }[] = [
  { label: '進行中', value: 'active' },
  { label: '已完成', value: 'completed' },
  { label: '已封存', value: 'archived' },
]

const selectedStatus = ref<GoalStatus | ''>('active')

watch(selectedStatus, (val) => {
  queryParams.status = val || undefined
  fetchData()
})

const totalProgress = computed(() => {
  if (list.value.length === 0) return 0
  const sum = list.value.reduce((acc, g) => acc + g.progress_percentage, 0)
  return Math.round(sum / list.value.length)
})
</script>

<template>
  <div class="space-y-6">
    <!-- 狀態篩選 -->
    <div class="flex justify-center gap-2 flex-wrap">
      <button
        v-for="opt in statusFilterOptions"
        :key="opt.value"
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
    <div v-if="!isLoading && list.length > 0" class="grid grid-cols-2 gap-4">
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

      <BaseEmptyState
        v-if="!isLoading && list.length === 0"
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
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <GoalCard
            v-for="goal in list"
            :key="goal.id"
            :goal="goal"
            @edit="openEdit"
            @delete="handleDelete"
            @archive="handleArchive"
          />
        </div>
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

    <button class="app-fab-glass" @click="openCreate">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
