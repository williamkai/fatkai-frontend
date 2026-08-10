<script setup lang="ts">
import { formatUtcIsoToLocalYmd } from '@/core/utils/date'
import { TRANSACTION_AMOUNT_SIGN, TRANSACTION_TYPE_DISPLAY_MAP } from '../constants/transactionType'
import type { TransactionItem } from '../types'
import { formatFinanceCurrency } from '../utils/formatFinanceAmount'

const { dashboard, isLoading, fetchDashboard } = useFinanceDashboard()
const { maskAmount } = useFinancePrivacy()

const formatTransactionAmount = (tx: TransactionItem) => {
  const sign = TRANSACTION_AMOUNT_SIGN[tx.transaction_type]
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
          <section class="lg:col-span-1 space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-gray-700 dark:text-zinc-200">帳戶總覽</h2>
            </div>
            <BaseCard :hoverable="false" class="!p-3">
              <DashboardAccountRow :accounts="dashboard.accounts" />
            </BaseCard>
          </section>

          <!-- 右欄：近期交易 -->
          <section class="lg:col-span-2 space-y-4">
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
              <ul v-else>
                <li
                  v-for="tx in dashboard.recent_transactions"
                  :key="tx.id"
                  class="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-zinc-700 last:border-0 hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors"
                >
                  <div
                    class="w-8 h-8 rounded-lg bg-gray-100 dark:bg-zinc-700 flex items-center justify-center text-sm shrink-0"
                  >
                    {{ TRANSACTION_TYPE_DISPLAY_MAP[tx.transaction_type].icon }}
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
                    :class="TRANSACTION_TYPE_DISPLAY_MAP[tx.transaction_type].color"
                  >
                    {{ formatTransactionAmount(tx) }}
                  </span>
                </li>
              </ul>
            </BaseCard>
          </section>
        </div>

        <!-- 預算 & 目標 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <!-- 預算摘要 -->
          <section class="space-y-4">
            <div class="flex items-center justify-between">
              <h2 class="text-base font-bold text-gray-700 dark:text-zinc-200">預算進度</h2>
            </div>
            <BaseCard :hoverable="false">
              <DashboardBudgetRow :budgets="dashboard.active_budgets" />
            </BaseCard>
          </section>

          <!-- 目標摘要 -->
          <section class="space-y-4">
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
              <ul class="space-y-3">
                <li
                  v-for="goal in dashboard.active_goals.slice(0, 4)"
                  :key="goal.id"
                  class="space-y-1.5"
                >
                  <div class="flex items-center justify-between">
                    <span class="text-sm font-semibold text-gray-700 dark:text-zinc-200 truncate">
                      {{ goal.name }}
                    </span>
                    <span
                      class="text-xs font-bold text-green-600 dark:text-green-400 shrink-0 ml-2"
                    >
                      {{ Math.round(goal.progress_percentage) }}%
                    </span>
                  </div>
                  <el-progress
                    :percentage="Math.min(goal.progress_percentage, 100)"
                    :stroke-width="6"
                    :show-text="false"
                    color="#10b981"
                  />
                </li>
              </ul>
            </BaseCard>
          </section>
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
