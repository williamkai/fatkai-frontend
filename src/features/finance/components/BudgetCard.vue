<script setup lang="ts">
import { computeProgressPercent } from '../utils/progressPercent'
import type { BudgetItem, BudgetSummaryRead } from '../types'
import { formatFinanceCurrency } from '../utils/formatFinanceAmount'

const props = defineProps<{
  summary?: BudgetSummaryRead
  budget?: BudgetItem
}>()

const emit = defineEmits<{
  (e: 'edit', budgetId: number): void
  (e: 'delete', budgetId: number): void
}>()

const { maskAmount } = useFinancePrivacy()

const displayBudget = computed(() => props.summary?.budget ?? props.budget)

const spentAmount = computed(() => Number(props.summary?.total_spent ?? 0))
const limitAmount = computed(() => Number(props.summary?.total_limit ?? 0))
const percentage = computed(() => {
  if (!limitAmount.value) return 0
  return computeProgressPercent(spentAmount.value, limitAmount.value)
})
const isOverBudget = computed(() => props.summary?.is_over_total ?? false)

const formattedSpent = computed(() => maskAmount(formatFinanceCurrency('$', spentAmount.value)))
const formattedLimit = computed(() => maskAmount(formatFinanceCurrency('$', limitAmount.value)))
const formattedRemaining = computed(() =>
  maskAmount(formatFinanceCurrency('$', Number(props.summary?.total_remaining ?? 0))),
)

const periodLabel = computed(() =>
  displayBudget.value?.period_type === 'monthly' ? '月預算' : '年預算',
)

const progressColor = computed(() => {
  if (isOverBudget.value) return 'var(--status-danger)'
  if (percentage.value >= 80) return 'var(--status-warning)'
  return 'var(--status-success)'
})

const summaryItems = computed(() => props.summary?.items ?? [])
</script>

<template>
  <BaseCard v-if="displayBudget" class="group relative">
    <BaseCardActions
      class="absolute top-3 right-3 transition-opacity"
      @edit="emit('edit', displayBudget.id)"
      @delete="emit('delete', displayBudget.id)"
    />

    <!-- 標頭 -->
    <div class="flex items-start gap-3 mb-4 pr-8">
      <div
        class="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600 dark:text-green-400 shrink-0"
      >
        <el-icon size="20"><i-ep-wallet /></el-icon>
      </div>
      <div class="flex-1 min-w-0">
        <p class="font-bold text-gray-800 dark:text-zinc-100 truncate leading-tight">
          {{ displayBudget.name }}
        </p>
        <div class="flex items-center gap-2 mt-0.5">
          <span class="text-xs text-gray-400 dark:text-zinc-500">{{ periodLabel }}</span>
          <el-tag
            v-if="displayBudget.is_active"
            size="small"
            type="success"
            effect="light"
            class="!text-xs"
            >啟用中</el-tag
          >
          <el-tag v-else size="small" type="info" effect="light" class="!text-xs">未啟用</el-tag>
        </div>
      </div>
    </div>

    <!-- 主進度條（僅有 summary 時顯示） -->
    <div v-if="summary && limitAmount > 0" class="mb-4">
      <div class="flex justify-between items-baseline mb-1.5">
        <span
          class="text-sm font-semibold"
          :class="isOverBudget ? 'text-red-500' : 'text-gray-700 dark:text-zinc-200'"
        >
          {{ formattedSpent }}
          <span class="text-xs text-gray-400 dark:text-zinc-500 font-normal">
            / {{ formattedLimit }}</span
          >
        </span>
        <span
          class="text-sm font-bold"
          :class="isOverBudget ? 'text-red-500' : 'text-gray-600 dark:text-zinc-300'"
        >
          {{ percentage }}%
        </span>
      </div>
      <el-progress
        :percentage="percentage"
        :stroke-width="8"
        :show-text="false"
        :color="progressColor"
        class="w-full"
      />
      <p
        class="text-xs mt-1.5"
        :class="isOverBudget ? 'text-red-500 font-semibold' : 'text-gray-400 dark:text-zinc-500'"
      >
        {{
          isOverBudget
            ? `超支 ${maskAmount(formatFinanceCurrency('$', Math.abs(Number(summary.total_remaining ?? 0))))}`
            : `剩餘 ${formattedRemaining}`
        }}
      </p>
    </div>

    <!-- 分類細項（僅有 summary 時顯示） -->
    <div v-if="summary && summaryItems.length > 0" class="space-y-2">
      <p class="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">
        分類明細
      </p>
      <ul class="space-y-2">
        <li
          v-for="item in summaryItems.slice(0, 3)"
          :key="item.category_id"
          class="flex items-center gap-2"
        >
          <div
            class="w-2 h-2 rounded-full shrink-0"
            :style="
              item.category.color
                ? `background-color: ${item.category.color}`
                : 'background-color: var(--status-success)'
            "
          ></div>
          <span class="text-xs text-gray-600 dark:text-zinc-400 flex-1 truncate">
            {{ item.category.icon ? item.category.icon + ' ' : '' }}{{ item.category.name }}
          </span>
          <span
            class="text-xs font-semibold"
            :class="item.is_over_budget ? 'text-red-500' : 'text-gray-600 dark:text-zinc-300'"
          >
            {{ maskAmount(formatFinanceCurrency('$', Number(item.spent_amount))) }}
          </span>
        </li>
      </ul>
      <p v-if="summaryItems.length > 3" class="text-xs text-gray-400 dark:text-zinc-500 text-right">
        +{{ summaryItems.length - 3 }} 個分類
      </p>
    </div>

    <!-- 週期（僅有 summary 時顯示） -->
    <div
      v-if="summary"
      class="mt-3 pt-3 border-t border-gray-100 dark:border-zinc-700 flex items-center justify-between"
    >
      <span class="text-xs text-gray-400 dark:text-zinc-500">
        {{ summary.period_start }} ~ {{ summary.period_end }}
      </span>
    </div>
  </BaseCard>
</template>
