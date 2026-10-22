<script setup lang="ts">
import {
  CHART_MACRO_COLORS,
  CHART_MEAL_COLORS,
  CHART_STATUS_COLORS,
  chartRemainderColor,
} from '@/components/Base/chartTheme'
import type { DailyDietDashboard } from '../types'

// 模板需要可變陣列（BaseDonutChart 的 colors prop 型別），從單一來源展開
const MEAL_CHART_COLORS = [...CHART_MEAL_COLORS]
const MACRO_CHART_COLORS = [...CHART_MACRO_COLORS]

const props = defineProps<{
  dashboard: DailyDietDashboard | null
}>()

const isExpanded = ref(true)
const chartContainer = ref<HTMLElement | null>(null)
const currentIndex = ref(0)

// nutrition_target_comparison 有物件就代表有完整目標比較資料
const hasNutritionTarget = computed(() => props.dashboard?.nutrition_target_comparison != null)

const hasData = computed(() =>
  (props.dashboard?.meal_groups ?? []).some((g) => g.total_calories > 0),
)

const totalCharts = computed(() => (hasNutritionTarget.value ? 3 : 2))

// ── 輪播控制邏輯 ──────────────────────────────────────────
const handleScroll = () => {
  if (!chartContainer.value) return

  const width = chartContainer.value.clientWidth
  if (width > 0) {
    currentIndex.value = Math.round(chartContainer.value.scrollLeft / width)
  }
}

const scrollToChart = (index: number) => {
  if (!chartContainer.value) return

  const width = chartContainer.value.clientWidth
  chartContainer.value.scrollTo({
    left: width * index,
    behavior: 'smooth',
  })
}

const prevChart = () => {
  const newIndex = (currentIndex.value - 1 + totalCharts.value) % totalCharts.value
  scrollToChart(newIndex)
}

const nextChart = () => {
  const newIndex = (currentIndex.value + 1) % totalCharts.value
  scrollToChart(newIndex)
}

// ── 圖一：熱量目標對比（有比較資料才顯示）────────────────────
/** 三個圓餅圖的數值都是熱量 */
const formatKcal = (value: number): string => `${Math.round(value)} kcal`

const calorieSeries = computed(() => {
  const tdee = props.dashboard?.nutrition_target_comparison
  if (!tdee) return []

  return [Math.round(tdee.calories.consumed), Math.max(Math.round(tdee.calories.remaining), 0)]
})

const themeStore = useThemeStore()

const calorieColors = computed(() => {
  const tdee = props.dashboard?.nutrition_target_comparison
  if (!tdee) return []

  const isExcess = tdee.calories.is_excess
  const remainder = chartRemainderColor(themeStore.isDark, isExcess)

  return [isExcess ? CHART_STATUS_COLORS.danger : CHART_STATUS_COLORS.primary, remainder]
})

const calorieCenterLabel = computed(() => {
  const tdee = props.dashboard?.nutrition_target_comparison
  if (!tdee) return ''

  return `目標 ${Math.round(tdee.calories.target)}`
})

const calorieCenterFormatter = computed(() => () => {
  const tdee = props.dashboard?.nutrition_target_comparison
  return `${Math.round(tdee?.calories.consumed ?? 0)} kcal`
})

// ── 圖二：各餐熱量分布（永遠顯示）───────────────────────────
const mealSeries = computed(() => {
  const map = new Map(
    (props.dashboard?.meal_groups ?? []).map((g) => [g.meal_type, g.total_calories]),
  )

  return [
    Math.round(map.get('breakfast') ?? 0),
    Math.round(map.get('lunch') ?? 0),
    Math.round(map.get('dinner') ?? 0),
    Math.round(map.get('snack') ?? 0),
  ]
})

const mealCenterFormatter = computed(() => () => {
  const total = mealSeries.value.reduce((a, b) => a + b, 0)
  return `${Math.round(total)} kcal`
})

// ── 圖三：三大營養素比例（永遠顯示）──────────────────────────
const macroSeries = computed(() => {
  const ratio = props.dashboard?.macro_ratio
  if (!ratio) return [0, 0, 0]

  return [
    Math.round(ratio.protein_calories),
    Math.round(ratio.fat_calories),
    Math.round(ratio.carbs_calories),
  ]
})

const macroCenterFormatter = computed(() => () => {
  const total = macroSeries.value.reduce((a, b) => a + b, 0)
  return `${Math.round(total)} kcal`
})

const isExcess = computed(
  () => props.dashboard?.nutrition_target_comparison?.calories.is_excess ?? false,
)

const excessCaloriesAbs = computed(() => {
  const remaining = props.dashboard?.nutrition_target_comparison?.calories.remaining
  return remaining == null ? 0 : Math.abs(Math.round(remaining))
})
</script>

<template>
  <div
    v-if="dashboard && hasData"
    class="bg-white dark:bg-zinc-800 rounded-3xl shadow-sm border border-gray-100 dark:border-zinc-700 p-5 md:p-6"
  >
    <div class="flex items-center justify-between mb-1">
      <h3 class="text-sm font-bold text-gray-400 uppercase tracking-widest">營養分析</h3>

      <button
        type="button"
        aria-controls="diet-log-charts"
        :aria-expanded="isExpanded"
        class="text-xs text-gray-400 hover:text-indigo-500 transition-colors flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-gray-50 dark:hover:bg-zinc-700"
        @click="isExpanded = !isExpanded"
      >
        {{ isExpanded ? '收起' : '展開' }}

        <el-icon class="transition-transform duration-300" :class="isExpanded ? 'rotate-180' : ''">
          <i-ep-arrow-down />
        </el-icon>
      </button>
    </div>

    <div v-show="isExpanded" class="mt-4 relative group">
      <button
        v-if="totalCharts > 1"
        type="button"
        aria-label="上一張營養圖表"
        class="md:hidden absolute -left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 flex items-center justify-center bg-white/90 dark:bg-zinc-700/90 shadow-md rounded-full text-gray-500 hover:text-indigo-500 border border-gray-100 dark:border-zinc-600 transition-all"
        @click="prevChart"
      >
        <el-icon>
          <i-ep-arrow-left />
        </el-icon>
      </button>

      <button
        v-if="totalCharts > 1"
        type="button"
        aria-label="下一張營養圖表"
        class="md:hidden absolute -right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 flex items-center justify-center bg-white/90 dark:bg-zinc-700/90 shadow-md rounded-full text-gray-500 hover:text-indigo-500 border border-gray-100 dark:border-zinc-600 transition-all"
        @click="nextChart"
      >
        <el-icon>
          <i-ep-arrow-right />
        </el-icon>
      </button>

      <div
        id="diet-log-charts"
        ref="chartContainer"
        class="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar md:grid md:overflow-visible"
        :class="hasNutritionTarget ? 'md:grid-cols-3 md:gap-4' : 'md:grid-cols-2 md:gap-6'"
        @scroll="handleScroll"
      >
        <div
          v-if="hasNutritionTarget"
          class="w-full shrink-0 snap-center flex flex-col items-center"
        >
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-2 text-center font-medium">
            熱量進度
            <span v-if="isExcess" class="text-red-500 ml-1">⚠️</span>
          </p>

          <BaseDonutChart
            aria-label="今日熱量進度圖"
            :series="calorieSeries"
            :labels="['已攝取', '剩餘']"
            :colors="calorieColors"
            :center-label="calorieCenterLabel"
            :center-formatter="calorieCenterFormatter"
            :value-formatter="formatKcal"
            :height="200"
            font-size="11px"
          />
        </div>

        <div class="w-full shrink-0 snap-center flex flex-col items-center">
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-2 text-center font-medium">
            各餐分布
          </p>

          <BaseDonutChart
            aria-label="各餐熱量分布圖"
            :series="mealSeries"
            :labels="['早餐', '午餐', '晚餐', '點心']"
            :colors="MEAL_CHART_COLORS"
            center-label="總攝取"
            :center-formatter="mealCenterFormatter"
            :value-formatter="formatKcal"
            :height="200"
            font-size="11px"
          />
        </div>

        <div class="w-full shrink-0 snap-center flex flex-col items-center">
          <p class="text-xs text-gray-500 dark:text-gray-400 mb-2 text-center font-medium">
            營養素比例
          </p>

          <BaseDonutChart
            aria-label="營養素比例圖"
            :series="macroSeries"
            :labels="['蛋白質', '脂肪', '碳水']"
            :colors="MACRO_CHART_COLORS"
            center-label="總熱量"
            :center-formatter="macroCenterFormatter"
            :value-formatter="formatKcal"
            :height="200"
            font-size="11px"
          />
        </div>
      </div>

      <div class="md:hidden flex justify-center items-center gap-2 mt-3">
        <button
          v-for="i in totalCharts"
          :key="i"
          type="button"
          :aria-label="`顯示第 ${i} 張營養圖表`"
          :aria-current="currentIndex === i - 1 ? 'true' : undefined"
          class="h-1.5 rounded-full transition-all duration-300"
          :class="
            currentIndex === i - 1 ? 'w-4 bg-indigo-500' : 'w-1.5 bg-gray-200 dark:bg-zinc-600'
          "
          @click="scrollToChart(i - 1)"
        />
      </div>

      <p
        v-if="hasNutritionTarget && isExcess"
        class="text-center text-xs text-red-500 font-bold mt-4"
      >
        ⚠️ 今日熱量已超標
        {{ excessCaloriesAbs }}
        kcal
      </p>
    </div>
  </div>
</template>

<style scoped>
/* 隱藏滾動條但保留滾動行為 */
.hide-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.hide-scrollbar::-webkit-scrollbar {
  display: none;
}
</style>
