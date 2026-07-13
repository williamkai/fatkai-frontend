<script setup lang="ts">
import { formatUtcIsoToLocalYmd } from '@/core/utils/date'
import type { TransactionItem, TransactionType } from '../types'
import { formatFinanceCurrency } from '../utils/format-finance-amount'

const { dashboard, isLoading, fetchDashboard } = useFinanceDashboard()
const { maskAmount } = useFinancePrivacy()

const TYPE_COLOR_MAP: Record<TransactionType, string> = {
  income: 'text-green-600 dark:text-green-400',
  expense: 'text-red-500 dark:text-red-400',
  transfer: 'text-blue-500 dark:text-blue-400',
  adjustment_add: 'text-teal-600 dark:text-teal-400',
  adjustment_sub: 'text-orange-500 dark:text-orange-400',
}

const TYPE_ICON_MAP: Record<TransactionType, string> = {
  income: '↑',
  expense: '↓',
  transfer: '⇄',
  adjustment_add: '▲',
  adjustment_sub: '▼',
}

const formatTransactionAmount = (tx: TransactionItem) => {
  const type = tx.transaction_type
  let sign = ''
  if (type === 'income' || type === 'adjustment_add') sign = '+'
  else if (type === 'expense' || type === 'adjustment_sub') sign = '-'
  return maskAmount(`${sign}${formatFinanceCurrency('$', Number(tx.amount))}`)
}

const formatDate = (dateStr: string) => {
  const ymd = formatUtcIsoToLocalYmd(dateStr)
  if (!ymd) return ''
  const [, month, day] = ymd.split('-')
  return `${Number(month)}/${Number(day)}`
}
</script>

<template>
  <div class="space-y-6">
    <div class="relative min-h-75">
      <BaseLoading :active="isLoading" text="載入財務資訊..." theme="green" />

      <template v-if="!isLoading && dashboard">
        <!-- 數字摘要列 -->
        <DashboardSummaryBar :dashboard="dashboard" />

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          <!-- 左欄：帳戶列表 -->
          <div class="lg:col-span-1 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-gray-700 dark:text-zinc-200">帳戶總覽</h2>
            </div>
            <BaseCard :hoverable="false" class="!p-3">
              <DashboardAccountRow :accounts="dashboard.accounts" />
            </BaseCard>
          </div>

          <!-- 右欄：近期交易 -->
          <div class="lg:col-span-2 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-gray-700 dark:text-zinc-200">近期交易</h2>
            </div>
            <BaseCard :hoverable="false" class="!p-0 overflow-hidden">
              <div
                v-if="dashboard.recent_transactions.length === 0"
                class="text-center py-10 text-sm text-gray-400 dark:text-zinc-500"
              >
                尚無交易記錄
              </div>
              <div v-else>
                <div
                  v-for="tx in dashboard.recent_transactions"
                  :key="tx.id"
                  class="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-zinc-700 last:border-0 hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors"
                >
                  <div
                    class="w-8 h-8 rounded-lg bg-gray-100 dark:bg-zinc-700 flex items-center justify-center text-sm shrink-0"
                  >
                    {{ TYPE_ICON_MAP[tx.transaction_type] ?? '·' }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold text-gray-800 dark:text-zinc-100 truncate">
                      {{ tx.merchant || tx.description || tx.category?.name || '交易' }}
                    </p>
                    <p class="text-xs text-gray-400 dark:text-zinc-500">
                      {{ tx.account.name }} · {{ formatDate(tx.transaction_at) }}
                    </p>
                  </div>
                  <span
                    class="text-sm font-bold tabular-nums"
                    :class="TYPE_COLOR_MAP[tx.transaction_type]"
                  >
                    {{ formatTransactionAmount(tx) }}
                  </span>
                </div>
              </div>
            </BaseCard>
          </div>
        </div>

        <!-- 預算 & 目標 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <!-- 預算摘要 -->
          <div class="space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-gray-700 dark:text-zinc-200">預算進度</h2>
            </div>
            <BaseCard :hoverable="false">
              <DashboardBudgetRow :budgets="dashboard.active_budgets" />
            </BaseCard>
          </div>

          <!-- 目標摘要 -->
          <div class="space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-gray-700 dark:text-zinc-200">儲蓄目標</h2>
            </div>
            <BaseCard :hoverable="false" class="space-y-3">
              <div
                v-if="dashboard.active_goals.length === 0"
                class="text-center py-6 text-sm text-gray-400 dark:text-zinc-500"
              >
                尚未設定儲蓄目標
              </div>
              <div
                v-for="goal in dashboard.active_goals.slice(0, 4)"
                :key="goal.id"
                class="space-y-1.5"
              >
                <div class="flex items-center justify-between">
                  <span class="text-sm font-semibold text-gray-700 dark:text-zinc-200 truncate">
                    {{ goal.name }}
                  </span>
                  <span class="text-xs font-bold text-green-600 dark:text-green-400 shrink-0 ml-2">
                    {{ Math.round(goal.progress_percentage) }}%
                  </span>
                </div>
                <el-progress
                  :percentage="Math.min(goal.progress_percentage, 100)"
                  :stroke-width="6"
                  :show-text="false"
                  color="#10b981"
                />
              </div>
            </BaseCard>
          </div>
        </div>
      </template>

      <!-- 空狀態 -->
      <BaseEmptyState
        v-if="!isLoading && !dashboard"
        icon="💹"
        title="無法載入財務資訊"
        description="請確認網路連線後重試"
        action-label="重新載入"
        @action="fetchDashboard"
      />
    </div>
  </div>
</template>
