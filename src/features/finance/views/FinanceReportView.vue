<script setup lang="ts">
import type { ApexOptions } from 'apexcharts'
import { todayTpeYmd } from '@/core/utils/date'
import {
  CHART_CATEGORY_FALLBACK_COLORS,
  CHART_FLOW_COLORS,
  CHART_STATUS_COLORS,
} from '@/components/Base/chartTheme'
import { formatFinanceCurrency } from '../utils/formatFinanceAmount'
import type { CategoryTransactionFilter } from '../types'

const {
  monthlyReport,
  trendReport,
  isMonthlyLoading,
  isTrendLoading,
  selectedYear,
  selectedMonth,
  trendMonths,
} = useFinanceReports()
const { amountHidden, maskAmount } = useFinancePrivacy()

/** 明細抽屜：該分類在目前報表月份（台北曆日）內的收入或支出 */
const detailFilter = ref<CategoryTransactionFilter | null>(null)
const isDetailOpen = ref(false)
function viewDetails(
  categoryId: number,
  categoryName: string,
  transactionType: 'income' | 'expense',
): void {
  const year = selectedYear.value
  const month = selectedMonth.value
  const lastDay = new Date(year, month, 0).getDate() // 純日曆運算，不涉及裝置時區
  const ym = `${year}-${String(month).padStart(2, '0')}`
  detailFilter.value = {
    categoryId,
    categoryName,
    transactionType,
    startDate: `${ym}-01`,
    endDate: `${ym}-${String(lastDay).padStart(2, '0')}`,
  }
  isDetailOpen.value = true
}

// 圖表 options／formatter 只在 options 物件換新時才會重繪；formatter 內呼叫 maskAmount 不會被
// Vue 追蹤，切換金額遮罩時必須明確讀取 amountHidden，讓下列 computed 重新產生
const chartAmountFormatter = computed(() => {
  void amountHidden.value
  return (val: number): string => maskAmount(formatFinanceCurrency('$', val))
})

const currentYear = Number(todayTpeYmd().slice(0, 4))
const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i)
const monthOptions = Array.from({ length: 12 }, (_, i) => ({ label: `${i + 1} 月`, value: i + 1 }))
const trendMonthOptions = [
  { label: '3 個月', value: 3 },
  { label: '6 個月', value: 6 },
  { label: '12 個月', value: 12 },
]

// 月報表：支出圓餅圖資料
const expenseDonutSeries = computed(() =>
  (monthlyReport.value?.expense_breakdown ?? []).map((item) => item.amount),
)
const expenseDonutLabels = computed(() =>
  (monthlyReport.value?.expense_breakdown ?? []).map((item) => item.category_name),
)
const pickChartColor = (color: string | null, index: number): string => {
  if (color) return color
  return (
    CHART_CATEGORY_FALLBACK_COLORS[index % CHART_CATEGORY_FALLBACK_COLORS.length] ??
    CHART_STATUS_COLORS.success
  )
}

const expenseDonutColors = computed((): string[] =>
  (monthlyReport.value?.expense_breakdown ?? []).map((item, i) =>
    pickChartColor(item.category_color, i),
  ),
)

const expenseCenterFormatter = computed(() => {
  void amountHidden.value
  const total = monthlyReport.value?.total_expense ?? 0
  return () => maskAmount(formatFinanceCurrency('$', total))
})

// 月報表：收入圓餅圖資料
const incomeDonutSeries = computed(() =>
  (monthlyReport.value?.income_breakdown ?? []).map((item) => item.amount),
)
const incomeDonutLabels = computed(() =>
  (monthlyReport.value?.income_breakdown ?? []).map((item) => item.category_name),
)
const incomeDonutColors = computed((): string[] =>
  (monthlyReport.value?.income_breakdown ?? []).map((item, i) =>
    pickChartColor(item.category_color, i),
  ),
)
const incomeCenterFormatter = computed(() => {
  void amountHidden.value
  const total = monthlyReport.value?.total_income ?? 0
  return () => maskAmount(formatFinanceCurrency('$', total))
})

// 趨勢折線圖資料
const trendCategories = computed(() =>
  (trendReport.value?.months ?? []).map((m) => `${m.year}/${m.month}`),
)
const trendSeries = computed<ApexOptions['series']>(() => [
  {
    name: '收入',
    data: (trendReport.value?.months ?? []).map((m) => m.income),
  },
  {
    name: '支出',
    data: (trendReport.value?.months ?? []).map((m) => m.expense),
  },
  {
    name: '結餘',
    data: (trendReport.value?.months ?? []).map((m) => m.balance),
  },
])

const hasTrendData = computed(() => (trendReport.value?.months?.length ?? 0) > 0)

const trendChartOptions = computed<ApexOptions>(() => ({
  colors: [...CHART_FLOW_COLORS],
  yaxis: {
    labels: {
      formatter: chartAmountFormatter.value,
    },
  },
  tooltip: {
    y: {
      formatter: chartAmountFormatter.value,
    },
  },
}))

const formatAmount = (val: number) => maskAmount(formatFinanceCurrency('$', val))

const balanceColor = computed(() => {
  const balance = Number(monthlyReport.value?.balance ?? 0)
  return balance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'
})
</script>

<template>
  <div class="space-y-8">
    <!-- === 月報表區塊 === -->
    <section class="space-y-4">
      <div class="flex items-center justify-between flex-wrap gap-3">
        <h2 class="text-lg font-bold text-gray-700 dark:text-zinc-200">月度報表</h2>
        <div class="flex items-center gap-2">
          <el-select v-model="selectedYear" aria-label="月報年份" class="w-24!" size="small">
            <el-option v-for="y in yearOptions" :key="y" :label="`${y} 年`" :value="y" />
          </el-select>
          <el-select v-model="selectedMonth" aria-label="月報月份" class="w-20!" size="small">
            <el-option v-for="m in monthOptions" :key="m.value" :label="m.label" :value="m.value" />
          </el-select>
        </div>
      </div>

      <div class="relative min-h-40">
        <BaseLoading :active="isMonthlyLoading" text="載入月報表..." theme="green" />

        <template v-if="!isMonthlyLoading && monthlyReport">
          <!-- 月度摘要卡 -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
            <BaseCard :hoverable="false" class="!p-4 text-center">
              <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">本月收入</p>
              <p class="text-xl font-black text-green-600 dark:text-green-400 tabular-nums">
                {{ formatAmount(monthlyReport.total_income) }}
              </p>
            </BaseCard>
            <BaseCard :hoverable="false" class="!p-4 text-center">
              <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">本月支出</p>
              <p class="text-xl font-black text-red-500 dark:text-red-400 tabular-nums">
                {{ formatAmount(monthlyReport.total_expense) }}
              </p>
            </BaseCard>
            <BaseCard :hoverable="false" class="!p-4 text-center">
              <p class="text-xs text-gray-400 dark:text-zinc-500 mb-1">本月結餘</p>
              <p class="text-xl font-black tabular-nums" :class="balanceColor">
                {{ formatAmount(monthlyReport.balance) }}
              </p>
            </BaseCard>
          </div>

          <!-- 圓餅圖 -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- 支出分類 -->
            <BaseCard :hoverable="false">
              <h3 class="text-sm font-bold text-gray-600 dark:text-zinc-300 mb-4">支出分類</h3>
              <div v-if="expenseDonutSeries.length > 0">
                <BaseDonutChart
                  aria-label="支出分類圓餅圖"
                  :series="expenseDonutSeries"
                  :labels="expenseDonutLabels"
                  :colors="expenseDonutColors"
                  :height="240"
                  center-label="支出"
                  :center-formatter="expenseCenterFormatter"
                  :value-formatter="chartAmountFormatter"
                />
                <!-- 明細列表 -->
                <ul class="mt-4 space-y-2">
                  <li
                    v-for="item in monthlyReport.expense_breakdown"
                    :key="item.category_id ?? item.category_name"
                    class="flex items-center gap-2"
                  >
                    <div
                      class="w-2.5 h-2.5 rounded-full shrink-0"
                      :style="
                        item.category_color
                          ? `background-color: ${item.category_color}`
                          : 'background-color: var(--status-success)'
                      "
                    />
                    <span class="text-xs text-gray-600 dark:text-zinc-400 flex-1 truncate">
                      {{ item.category_icon ? item.category_icon + ' ' : ''
                      }}{{ item.category_name }}
                    </span>
                    <span
                      class="text-xs font-semibold text-gray-700 dark:text-zinc-300 tabular-nums"
                    >
                      {{ formatAmount(item.amount) }}
                    </span>
                    <span class="text-xs text-gray-400 dark:text-zinc-500 w-8 text-right">
                      {{ item.percentage.toFixed(1) }}%
                    </span>
                    <button
                      v-if="item.category_id != null"
                      type="button"
                      class="text-xs text-green-600 dark:text-green-400 hover:underline shrink-0"
                      :aria-label="`查看${item.category_name}明細`"
                      @click="viewDetails(item.category_id, item.category_name, 'expense')"
                    >
                      明細
                    </button>
                  </li>
                </ul>
              </div>
              <div v-else class="text-center py-10 text-sm text-gray-400 dark:text-zinc-500">
                本月無支出記錄
              </div>
            </BaseCard>

            <!-- 收入分類 -->
            <BaseCard :hoverable="false">
              <h3 class="text-sm font-bold text-gray-600 dark:text-zinc-300 mb-4">收入分類</h3>
              <div v-if="incomeDonutSeries.length > 0">
                <BaseDonutChart
                  aria-label="收入分類圓餅圖"
                  :series="incomeDonutSeries"
                  :labels="incomeDonutLabels"
                  :colors="incomeDonutColors"
                  :height="240"
                  center-label="收入"
                  :center-formatter="incomeCenterFormatter"
                  :value-formatter="chartAmountFormatter"
                />
                <ul class="mt-4 space-y-2">
                  <li
                    v-for="item in monthlyReport.income_breakdown"
                    :key="item.category_id ?? item.category_name"
                    class="flex items-center gap-2"
                  >
                    <div
                      class="w-2.5 h-2.5 rounded-full shrink-0"
                      :style="
                        item.category_color
                          ? `background-color: ${item.category_color}`
                          : 'background-color: var(--status-success)'
                      "
                    />
                    <span class="text-xs text-gray-600 dark:text-zinc-400 flex-1 truncate">
                      {{ item.category_icon ? item.category_icon + ' ' : ''
                      }}{{ item.category_name }}
                    </span>
                    <span
                      class="text-xs font-semibold text-gray-700 dark:text-zinc-300 tabular-nums"
                    >
                      {{ formatAmount(item.amount) }}
                    </span>
                    <span class="text-xs text-gray-400 dark:text-zinc-500 w-8 text-right">
                      {{ item.percentage.toFixed(1) }}%
                    </span>
                    <button
                      v-if="item.category_id != null"
                      type="button"
                      class="text-xs text-green-600 dark:text-green-400 hover:underline shrink-0"
                      :aria-label="`查看${item.category_name}明細`"
                      @click="viewDetails(item.category_id, item.category_name, 'income')"
                    >
                      明細
                    </button>
                  </li>
                </ul>
              </div>
              <div v-else class="text-center py-10 text-sm text-gray-400 dark:text-zinc-500">
                本月無收入記錄
              </div>
            </BaseCard>
          </div>
        </template>

        <div
          v-if="!isMonthlyLoading && !monthlyReport"
          class="text-center py-10 text-sm text-gray-400 dark:text-zinc-500"
        >
          無法載入月報表
        </div>
      </div>
    </section>

    <!-- === 趨勢圖區塊 === -->
    <section class="space-y-4">
      <div class="flex items-center justify-between flex-wrap gap-3">
        <h2 class="text-lg font-bold text-gray-700 dark:text-zinc-200">收支趨勢</h2>
        <div class="flex gap-2">
          <button
            v-for="opt in trendMonthOptions"
            :key="opt.value"
            type="button"
            @click="trendMonths = opt.value"
            class="px-3 py-1 rounded-full text-xs font-semibold transition-all duration-200"
            :class="
              trendMonths === opt.value
                ? 'bg-green-600 text-white shadow-md shadow-green-500/20'
                : 'bg-white dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-gray-200 dark:border-zinc-700 hover:border-green-400'
            "
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <BaseCard :hoverable="false">
        <div class="relative min-h-40">
          <BaseLoading :active="isTrendLoading" text="載入趨勢中..." theme="green" />
          <div v-if="!isTrendLoading && hasTrendData">
            <BaseChart
              aria-label="收支趨勢圖"
              type="area"
              :height="300"
              :series="trendSeries"
              :categories="trendCategories"
              :options="trendChartOptions"
            />
          </div>
          <div
            v-else-if="!isTrendLoading && trendReport"
            class="text-center py-10 text-sm text-gray-400 dark:text-zinc-500"
          >
            尚無趨勢資料
          </div>
          <div
            v-else-if="!isTrendLoading && !trendReport"
            class="text-center py-10 text-sm text-gray-400 dark:text-zinc-500"
          >
            無法載入趨勢資料
          </div>
        </div>
      </BaseCard>
    </section>

    <CategoryTransactionDrawer v-model:visible="isDetailOpen" :filter="detailFilter" />
  </div>
</template>
