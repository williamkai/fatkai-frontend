<script setup lang="ts">
import type { FinanceDashboard } from '../../types'

const props = defineProps<{
  dashboard: FinanceDashboard
}>()

const { amountHidden, toggleAmountHidden, maskAmount } = useFinancePrivacy()

const stats = computed(() => [
  {
    label: '淨資產',
    value: Number(props.dashboard.net_worth),
    color: 'text-green-600 dark:text-green-400',
    bg: 'bg-green-50 dark:bg-green-900/20',
    icon: '💰',
    isNetWorth: true,
  },
  {
    label: '本月收入',
    value: Number(props.dashboard.monthly_income),
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    icon: '↑',
    isNetWorth: false,
  },
  {
    label: '本月支出',
    value: Number(props.dashboard.monthly_expense),
    color: 'text-red-500 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-900/20',
    icon: '↓',
    isNetWorth: false,
  },
  {
    label: '本月結餘',
    value: Number(props.dashboard.monthly_balance),
    color:
      Number(props.dashboard.monthly_balance) >= 0
        ? 'text-teal-600 dark:text-teal-400'
        : 'text-red-500 dark:text-red-400',
    bg:
      Number(props.dashboard.monthly_balance) >= 0
        ? 'bg-teal-50 dark:bg-teal-900/20'
        : 'bg-red-50 dark:bg-red-900/20',
    icon: Number(props.dashboard.monthly_balance) >= 0 ? '✓' : '!',
    isNetWorth: false,
  },
])

const formatAmount = (val: number) =>
  val.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
</script>

<template>
  <div>
    <!-- 標題列 + 眼睛按鈕 -->
    <div class="flex items-center justify-between mb-3">
      <h2 class="text-sm font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
        財務概覽
      </h2>
      <button
        type="button"
        class="flex items-center gap-1.5 text-xs text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors px-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-700"
        @click="toggleAmountHidden"
      >
        <el-icon size="14">
          <i-ep-view v-if="amountHidden" />
          <i-ep-hide v-else />
        </el-icon>
        {{ amountHidden ? '顯示金額' : '隱藏金額' }}
      </button>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <BaseCard v-for="stat in stats" :key="stat.label" :hoverable="false" class="!p-4">
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold shrink-0"
            :class="stat.bg"
          >
            <span :class="stat.color">{{ stat.icon }}</span>
          </div>
          <div class="min-w-0">
            <p class="text-xs text-gray-400 dark:text-zinc-500 font-medium">{{ stat.label }}</p>
            <p
              class="text-lg font-black tabular-nums leading-tight truncate"
              :class="
                amountHidden
                  ? 'text-gray-300 dark:text-zinc-600'
                  : stat.isNetWorth
                    ? 'text-gray-900 dark:text-zinc-50'
                    : stat.color
              "
            >
              {{ maskAmount(`$${formatAmount(stat.value)}`) }}
            </p>
          </div>
        </div>
      </BaseCard>
    </div>
  </div>
</template>
