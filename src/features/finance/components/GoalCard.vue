<script setup lang="ts">
import { roundProgressPercent } from '../utils/progressPercent'

import type { GoalItem, GoalStatus } from '../types'
import {
  FINANCE_AMOUNT_WITH_CENTS,
  formatFinanceCurrency,
  subtractFinanceAmounts,
} from '../utils/formatFinanceAmount'

const props = defineProps<{
  goal: GoalItem
  archiving?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', item: GoalItem): void
  (e: 'delete', id: number): void
  (e: 'archive', item: GoalItem): void
}>()

const { maskAmount } = useFinancePrivacy()

const progressColor = computed(() => {
  const p = props.goal.progress_percentage
  if (p >= 100) return 'var(--status-success)'
  if (p >= 60) return 'var(--status-primary)'
  if (p >= 30) return 'var(--status-warning)'
  return 'var(--status-muted)'
})

const formattedCurrent = computed(() =>
  maskAmount(
    formatFinanceCurrency('$', Number(props.goal.current_amount), FINANCE_AMOUNT_WITH_CENTS),
  ),
)
const formattedTarget = computed(() =>
  maskAmount(
    formatFinanceCurrency('$', Number(props.goal.target_amount), FINANCE_AMOUNT_WITH_CENTS),
  ),
)
const remaining = computed(() =>
  Math.max(
    0,
    subtractFinanceAmounts(Number(props.goal.target_amount), Number(props.goal.current_amount)),
  ),
)
const formattedRemaining = computed(() =>
  maskAmount(formatFinanceCurrency('$', remaining.value, FINANCE_AMOUNT_WITH_CENTS)),
)

const targetDateLabel = computed(() => {
  if (!props.goal.target_date) return null
  const [year, month, day] = props.goal.target_date.split('-')
  const targetDate = new Date(Number(year), Number(month) - 1, Number(day))
  return targetDate.toLocaleDateString('zh-TW', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
})

type GoalStatusDisplay = { label: string; type: 'success' | 'info' | 'warning' }

const STATUS_MAP: Record<GoalStatus, GoalStatusDisplay> = {
  active: { label: '進行中', type: 'success' },
  completed: { label: '已完成', type: 'info' },
  archived: { label: '已封存', type: 'warning' },
}

const statusInfo = computed(() => STATUS_MAP[props.goal.status])
</script>

<template>
  <BaseCard class="group relative flex flex-col items-center text-center">
    <BaseCardActions
      class="absolute top-3 right-3 transition-opacity"
      @edit="emit('edit', goal)"
      @delete="emit('delete', goal.id)"
    />

    <!-- 標題 -->
    <div class="w-full pr-8 mb-4 text-left">
      <p class="font-bold text-gray-800 dark:text-zinc-100 truncate">{{ goal.name }}</p>
      <div class="flex items-center gap-2 flex-wrap mt-1">
        <el-tag :type="statusInfo.type" size="small" effect="light">
          {{ statusInfo.label }}
        </el-tag>
        <el-tag size="small" type="success" effect="plain"> 🔗 帳戶追蹤 </el-tag>
      </div>
    </div>

    <!-- 圓形進度 -->
    <el-progress
      type="circle"
      :percentage="Math.min(goal.progress_percentage, 100)"
      :width="110"
      :stroke-width="8"
      :color="progressColor"
    >
      <template #default>
        <div class="text-center leading-tight">
          <div class="text-lg font-black" :style="{ color: progressColor }">
            {{ roundProgressPercent(goal.progress_percentage) }}%
          </div>
          <div class="text-xs text-gray-400 dark:text-zinc-500">達成率</div>
        </div>
      </template>
    </el-progress>

    <!-- 金額資訊 -->
    <div class="w-full mt-4 space-y-2">
      <div
        class="flex justify-between items-center text-sm rounded-xl p-2.5 bg-gray-50 dark:bg-zinc-700/40"
      >
        <span class="text-gray-500 dark:text-zinc-400">已存</span>
        <span class="font-bold text-gray-800 dark:text-zinc-100">{{ formattedCurrent }}</span>
      </div>
      <div
        class="flex justify-between items-center text-sm rounded-xl p-2.5 bg-green-50 dark:bg-green-900/20"
      >
        <span class="text-gray-500 dark:text-zinc-400">目標</span>
        <span class="font-bold text-green-700 dark:text-green-400">{{ formattedTarget }}</span>
      </div>
      <div
        v-if="goal.status === 'active' && remaining > 0"
        class="flex justify-between items-center text-sm rounded-xl p-2.5 bg-indigo-50 dark:bg-indigo-900/20"
      >
        <span class="text-gray-500 dark:text-zinc-400">距目標</span>
        <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ formattedRemaining }}</span>
      </div>
    </div>

    <!-- 目標日期 -->
    <div
      v-if="targetDateLabel"
      class="w-full mt-3 pt-3 border-t border-gray-100 dark:border-zinc-700 flex items-center gap-1.5"
    >
      <el-icon class="text-gray-400 text-xs"><i-ep-calendar /></el-icon>
      <span class="text-xs text-gray-400 dark:text-zinc-500">{{ targetDateLabel }}</span>
    </div>

    <!-- 綁定帳戶 -->
    <div v-if="goal.linked_account" class="w-full mt-2 flex items-center gap-1.5">
      <el-icon class="text-green-500 text-xs"><i-ep-link /></el-icon>
      <span class="text-xs text-green-600 dark:text-green-400 font-medium">{{
        goal.linked_account.name
      }}</span>
      <span class="text-xs text-gray-400 dark:text-zinc-500">（帳戶餘額自動追蹤）</span>
    </div>

    <!-- 備註 -->
    <p
      v-if="goal.note"
      class="w-full text-xs text-gray-400 dark:text-zinc-500 mt-2 text-left truncate"
    >
      {{ goal.note }}
    </p>

    <div
      v-if="goal.status === 'completed'"
      class="w-full mt-3 pt-3 border-t border-gray-100 dark:border-zinc-700 grid grid-cols-2 gap-2"
    >
      <el-button size="small" plain @click="emit('edit', goal)">提高目標</el-button>
      <el-button
        size="small"
        type="success"
        :loading="archiving"
        :disabled="archiving"
        @click="emit('archive', goal)"
      >
        結束封存
      </el-button>
    </div>
  </BaseCard>
</template>
