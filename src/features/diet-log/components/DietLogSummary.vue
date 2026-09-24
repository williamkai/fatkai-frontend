<script setup lang="ts">
import { addDaysToYmd } from '@/core/utils/date'
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import type { DailyDietDashboard, MacroDetail } from '../types'

const props = defineProps<{
  modelValue: string
  dashboard: DailyDietDashboard | null
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: string): void
}>()

const changeDate = (days: number) => {
  emit('update:modelValue', addDaysToYmd(props.modelValue, days))
}

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const displayDate = computed(() => {
  const today = new Date()
  const [year, month, day] = props.modelValue.split('-')
  const current = new Date(Number(year), Number(month) - 1, Number(day))
  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  if (isSameDay(current, today)) return '今天'
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (isSameDay(current, yesterday)) return '昨天'
  const weekDay = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][current.getDay()]
  return `${current.getMonth() + 1}月${current.getDate()}日 (${weekDay})`
})

// 熱量進度條：有 TDEE 才顯示真實比例，否則不顯示
const calorieProgress = computed(() => {
  const comparison = props.dashboard?.nutrition_target_comparison

  if (!comparison || comparison.calories.target <= 0) {
    return null
  }

  const pct = Math.min((comparison.calories.consumed / comparison.calories.target) * 100, 100)

  return {
    percent: Math.round(pct),
    consumed: Math.round(comparison.calories.consumed),
    target: Math.round(comparison.calories.target),
    isExcess: comparison.calories.is_excess,
  }
})

const totalCalories = computed(() =>
  Math.round(
    props.dashboard?.nutrition_target_comparison?.calories.consumed ??
      props.dashboard?.meal_groups.reduce((sum, g) => sum + g.total_calories, 0) ??
      0,
  ),
)

/**
 * 依 TDEE 目標比對值推導營養素克數；無 TDEE 資料時退回由熱量佔比反推（calories ÷ 每克熱量）。
 */
function deriveMacroGrams(
  detail: MacroDetail | undefined,
  ratioCalories: number | undefined,
  caloriesPerGram: number,
): { consumed: number; target: number | null; isExcess: boolean } {
  return {
    consumed: Math.round(detail?.consumed ?? (ratioCalories ? ratioCalories / caloriesPerGram : 0)),
    target: detail ? Math.round(detail.target) : null,
    isExcess: detail?.is_excess ?? false,
  }
}

const macrosConfig = computed(() => {
  const tdee = props.dashboard?.nutrition_target_comparison
  const ratio = props.dashboard?.macro_ratio

  return [
    {
      label: '蛋白質',
      unit: 'g',
      ...deriveMacroGrams(tdee?.protein, ratio?.protein_calories, 4),
      color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
      excessColor: 'bg-emerald-200 text-emerald-800 dark:bg-emerald-800/50 dark:text-emerald-300',
    },
    {
      label: '脂肪',
      unit: 'g',
      ...deriveMacroGrams(tdee?.fat, ratio?.fat_calories, 9),
      color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
      excessColor: 'bg-yellow-200 text-yellow-800 dark:bg-yellow-800/50 dark:text-yellow-300',
    },
    {
      label: '碳水',
      unit: 'g',
      ...deriveMacroGrams(tdee?.carbs, ratio?.carbs_calories, 4),
      color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      excessColor: 'bg-blue-200 text-blue-800 dark:bg-blue-800/50 dark:text-blue-300',
    },
    {
      label: '鈉',
      unit: 'mg',
      consumed: Math.round(
        props.dashboard?.meal_groups.reduce(
          (sum, g) => sum + g.logs.reduce((s, l) => s + l.logged_sodium, 0),
          0,
        ) ?? 0,
      ),
      target: null,
      isExcess: false,
      color: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
      excessColor: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    },
  ]
})
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800 p-5 md:p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-zinc-700 relative overflow-hidden transition-all duration-300"
  >
    <div
      class="absolute top-0 right-0 w-48 h-48 bg-indigo-50 dark:bg-indigo-900/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"
      aria-hidden="true"
    />
    <div
      v-if="loading"
      role="status"
      aria-label="正在載入飲食摘要"
      class="absolute inset-0 bg-white/50 dark:bg-zinc-800/50 z-20 flex items-center justify-center backdrop-blur-sm rounded-3xl"
    >
      <div
        class="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full"
      />
    </div>

    <div class="flex flex-col lg:flex-row gap-6 lg:gap-8 relative z-10">
      <!-- 日期選擇器（不變） -->
      <div class="flex flex-col justify-between min-w-50">
        <div>
          <h2 class="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 text-center">
            DATE
          </h2>
          <div
            class="flex items-center gap-2 bg-gray-50 dark:bg-zinc-900/50 p-1.5 rounded-2xl border border-gray-100 dark:border-zinc-700"
          >
            <button
              type="button"
              aria-label="前一天"
              @click="changeDate(-1)"
              class="p-3 hover:bg-white dark:hover:bg-zinc-700 rounded-xl transition-all shadow-sm hover:shadow text-gray-500 dark:text-gray-400 active:scale-95"
            >
              <el-icon><i-ep-arrow-left /></el-icon>
            </button>
            <div class="relative flex-1 text-center cursor-pointer group select-none py-1">
              <div class="pointer-events-none">
                <p
                  class="text-xs text-gray-400 group-hover:text-indigo-500 transition-colors summary-date-picker-label"
                >
                  {{ modelValue }}
                </p>
                <h3
                  class="text-lg font-black text-gray-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors flex items-center justify-center gap-2"
                >
                  {{ displayDate }}
                  <el-icon class="text-xs opacity-50"><i-ep-calendar /></el-icon>
                </h3>
              </div>
              <el-date-picker
                :model-value="modelValue"
                aria-label="飲食紀錄日期"
                type="date"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :clearable="false"
                :editable="false"
                :placement="pickerPlacement"
                :teleported="true"
                :popper-options="pickerPopperOptions"
                class="summary-date-picker-trigger"
                @update:model-value="(val: string) => emit('update:modelValue', val)"
              />
            </div>
            <button
              type="button"
              aria-label="後一天"
              @click="changeDate(1)"
              class="p-3 hover:bg-white dark:hover:bg-zinc-700 rounded-xl transition-all shadow-sm hover:shadow text-gray-500 dark:text-gray-400 active:scale-95"
            >
              <el-icon><i-ep-arrow-right /></el-icon>
            </button>
          </div>
        </div>
        <p class="hidden lg:block text-xs text-gray-400 mt-4 leading-relaxed text-center">
          💡 提示：點擊日期可開啟日曆，<br />左右按鈕可快速切換前後天。
        </p>
      </div>

      <div class="hidden lg:block w-px bg-gray-100 dark:bg-zinc-700 my-2" />

      <!-- 熱量 + 營養素 -->
      <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <!-- 熱量卡片 -->
        <div
          class="bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl p-5 flex flex-col justify-between border border-indigo-100 dark:border-indigo-500/30 relative overflow-hidden sm:col-span-2 md:col-span-1"
        >
          <div
            aria-hidden="true"
            class="absolute -right-4 -top-4 w-24 h-24 bg-indigo-200 dark:bg-indigo-500/20 rounded-full blur-2xl"
          />
          <div>
            <p class="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
              Calories Intake
            </p>
            <h3 class="text-3xl font-black text-indigo-600 dark:text-indigo-400">
              {{ totalCalories }}
              <span class="text-sm font-medium text-indigo-400/80">kcal</span>
            </h3>
            <!-- 有 TDEE 才顯示目標 -->
            <p v-if="calorieProgress" class="text-xs text-indigo-400 mt-1">
              目標 {{ calorieProgress.target }} kcal
              <span v-if="calorieProgress.isExcess" class="text-red-400 font-bold ml-1"
                >超標！</span
              >
            </p>
          </div>
          <div class="mt-4">
            <div
              class="h-2 w-full bg-indigo-200 dark:bg-indigo-900/50 rounded-full overflow-hidden"
            >
              <div
                v-if="calorieProgress"
                role="progressbar"
                aria-label="熱量攝取進度"
                :aria-valuenow="calorieProgress.consumed"
                aria-valuemin="0"
                :aria-valuemax="calorieProgress.target"
                class="h-full rounded-full transition-all duration-700"
                :class="calorieProgress.isExcess ? 'bg-red-500' : 'bg-indigo-500'"
                :style="{ width: `${calorieProgress.percent}%` }"
              />
              <div v-else class="h-full bg-indigo-300 w-0 rounded-full" />
            </div>
            <p class="text-[10px] text-indigo-400 mt-1 text-right">
              {{ calorieProgress ? `${calorieProgress.percent}%` : '請先建立體態紀錄以顯示目標' }}
            </p>
          </div>
        </div>

        <!-- 營養素四格 -->
        <div class="grid grid-cols-2 gap-3 sm:col-span-2 md:col-span-1">
          <div
            v-for="macro in macrosConfig"
            :key="macro.label"
            class="rounded-2xl p-3 flex flex-col justify-center items-start transition-colors"
            :class="macro.isExcess ? macro.excessColor : macro.color"
          >
            <p class="text-[10px] font-bold opacity-70 uppercase mb-0.5 flex items-center gap-1">
              {{ macro.label }}
              <span v-if="macro.isExcess" class="text-red-500">⚠️</span>
            </p>
            <div class="flex items-baseline gap-1">
              <span class="text-xl font-black">{{ macro.consumed }}</span>
              <span class="text-xs opacity-70">{{ macro.unit }}</span>
            </div>
            <p v-if="macro.target !== null" class="text-[10px] opacity-60 mt-0.5">
              / {{ macro.target }} {{ macro.unit }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
