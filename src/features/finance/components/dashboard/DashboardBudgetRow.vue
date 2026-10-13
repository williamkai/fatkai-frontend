<script setup lang="ts">
import { computeProgressPercent } from '../../utils/progressPercent'
import type { BudgetSummaryRead } from '../../types'
import { formatFinanceCurrency } from '../../utils/formatFinanceAmount'

defineProps<{
  budgets: BudgetSummaryRead[]
}>()

const { maskAmount } = useFinancePrivacy()

const getProgressColor = (summary: BudgetSummaryRead): string => {
  if (summary.is_over_total) return 'var(--status-danger)'
  const pct = summary.total_limit
    ? (Number(summary.total_spent) / Number(summary.total_limit)) * 100
    : 0
  if (pct >= 80) return 'var(--status-warning)'
  return 'var(--status-success)'
}

const getPercentage = (summary: BudgetSummaryRead): number => {
  if (!summary.total_limit) return 0
  return computeProgressPercent(Number(summary.total_spent), Number(summary.total_limit))
}
</script>

<template>
  <ul v-if="budgets.length > 0" class="space-y-3">
    <li v-for="summary in budgets" :key="summary.budget.id" class="space-y-1.5">
      <div class="flex items-center justify-between">
        <span class="text-sm font-semibold text-gray-700 dark:text-zinc-200 truncate">
          {{ summary.budget.name }}
          <el-icon v-if="summary.is_over_total" class="text-red-500 align-middle ml-1">
            <i-ep-warning-filled />
          </el-icon>
        </span>
        <span
          class="text-xs font-bold shrink-0 ml-2"
          :class="summary.is_over_total ? 'text-red-500' : 'text-gray-500 dark:text-zinc-400'"
        >
          {{
            summary.total_limit
              ? `${maskAmount(formatFinanceCurrency('$', Number(summary.total_spent)))} / ${maskAmount(formatFinanceCurrency('$', Number(summary.total_limit)))}`
              : maskAmount(formatFinanceCurrency('$', Number(summary.total_spent)))
          }}
          <span v-if="summary.is_over_total" class="ml-1">（超支）</span>
        </span>
      </div>
      <el-progress
        v-if="summary.total_limit"
        :percentage="getPercentage(summary)"
        :stroke-width="6"
        :show-text="false"
        :color="getProgressColor(summary)"
      />
    </li>
  </ul>
  <div v-else class="text-center py-6 text-sm text-gray-400 dark:text-zinc-500">
    尚未設定任何預算
  </div>
</template>
