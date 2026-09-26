<script setup lang="ts">
import { addDaysToYmd } from '@/core/utils/date'
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import type { BodyMetricItem } from '../types'
import { GOAL_TYPE_LABEL } from '@/features/user/types'

const props = defineProps<{
  modelValue: string
  current: BodyMetricItem | null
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

// ─── 沿用數據 (LOCF) 判斷 ────────────────────────────────────
// 判斷當前抓到的資料日期，是否與畫面上選擇的日期不同
const isHistoricalData = computed(() => {
  if (!props.current) return false
  return props.current.record_date !== props.modelValue
})

// 格式化沿用資料的日期 (例如: 2026-03-28 -> "3/28")
const pastDateLabel = computed(() => {
  if (!props.current) return ''
  // 加上預設值 ='0'，確保推斷型別為 string
  const [, m = '0', d = '0'] = props.current.record_date.split('-')
  return `${parseInt(m)}/${parseInt(d)}`
})

const CARD_CONFIG = [
  {
    key: 'weight',
    label: '體重',
    unit: 'kg',
    class: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300',
    digits: 1,
  },
  {
    key: 'height',
    label: '身高',
    unit: 'cm',
    class: 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300',
    digits: 1,
  },
  {
    key: 'body_fat',
    label: '體脂率',
    unit: '%',
    class: 'bg-pink-50 text-pink-700 dark:bg-pink-900/20 dark:text-pink-300',
    digits: 1,
  },
  {
    key: 'bmr',
    label: 'BMR',
    unit: 'kcal',
    class: 'bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300',
    digits: 0,
  },
] as const

type CardKey = (typeof CARD_CONFIG)[number]['key']

const formatNumber = (val: number | null | undefined, digits = 1) => {
  if (val === null || val === undefined) return '--'
  return Number(val.toFixed(digits))
}
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800 p-5 md:p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-zinc-700 relative overflow-hidden transition-all duration-300"
  >
    <div
      class="absolute top-0 right-0 w-48 h-48 bg-emerald-50 dark:bg-emerald-900/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"
    ></div>

    <div
      v-if="loading"
      class="absolute inset-0 bg-white/50 dark:bg-zinc-800/50 z-20 flex items-center justify-center backdrop-blur-sm rounded-3xl"
    >
      <div
        class="animate-spin h-8 w-8 border-4 border-emerald-500 border-t-transparent rounded-full"
      ></div>
    </div>

    <div class="flex flex-col lg:flex-row gap-6 lg:gap-8 relative z-10">
      <div class="flex flex-col justify-between min-w-50">
        <div>
          <h2 class="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 text-center">
            BODY METRIC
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
                  class="text-xs text-gray-400 group-hover:text-emerald-500 transition-colors summary-date-picker-label"
                >
                  {{ modelValue }}
                </p>
                <h3
                  class="text-lg font-black text-gray-800 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center justify-center gap-2"
                >
                  {{ displayDate }}
                  <el-icon class="text-xs opacity-50"><i-ep-calendar /></el-icon>
                </h3>
              </div>
              <el-date-picker
                :model-value="modelValue"
                aria-label="摘要日期"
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

          <div class="mt-3 h-5 flex justify-center items-center">
            <span
              v-if="isHistoricalData"
              class="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 text-[10px] font-bold rounded-lg border border-amber-200 dark:border-amber-800/50"
            >
              <el-icon><i-ep-info-filled /></el-icon>
              沿用 {{ pastDateLabel }} 數據
            </span>
            <span
              v-else-if="!current && !loading"
              class="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 dark:bg-zinc-800/80 text-gray-500 dark:text-gray-400 text-[10px] font-bold rounded-lg"
            >
              尚未有紀錄
            </span>
          </div>
        </div>

        <p class="hidden lg:block text-xs text-gray-400 mt-4 leading-relaxed text-center">
          💡 提示：點擊日期可開啟日曆，<br />左右按鈕可快速切換前後天。
        </p>
      </div>

      <div class="hidden lg:block w-px bg-gray-100 dark:bg-zinc-700 my-2"></div>

      <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          class="bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl p-5 flex flex-col justify-between border border-emerald-100 dark:border-emerald-500/30 relative overflow-hidden sm:col-span-2 md:col-span-1"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-emerald-200 dark:bg-emerald-500/20 rounded-full blur-2xl"
          ></div>
          <div>
            <p class="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">TDEE</p>
            <h3 class="text-3xl font-black text-emerald-600 dark:text-emerald-400">
              {{ formatNumber(current?.tdee ?? null, 0) }}
              <span class="text-sm font-medium text-emerald-500/80">kcal</span>
            </h3>
          </div>
          <!-- 目標熱量 (target_calories = TDEE + calorie_offset) -->
          <div v-if="current?.target_calories" class="mt-3 space-y-1">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                目標熱量：{{ formatNumber(current.target_calories, 0) }} kcal
              </span>
              <span
                class="text-[10px] px-1.5 py-0.5 rounded-full font-bold"
                :class="{
                  'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400':
                    current.goal_type === 'cut',
                  'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400':
                    current.goal_type === 'maintain',
                  'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400':
                    current.goal_type === 'bulk',
                }"
              >
                {{ GOAL_TYPE_LABEL[current.goal_type] }}
              </span>
            </div>
            <p
              v-if="current.calorie_offset !== 0"
              class="text-[10px] text-emerald-600/70 dark:text-emerald-400/60"
            >
              熱量缺口：{{ current.calorie_offset > 0 ? '+' : '' }}{{ current.calorie_offset }} kcal
            </p>
          </div>
          <p
            v-else-if="!current?.tdee"
            class="mt-3 text-xs text-emerald-700/80 dark:text-emerald-200/80"
          >
            請補充身高、活動量、性別與生日以計算 TDEE
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3 sm:col-span-2 md:col-span-1">
          <div
            v-for="config in CARD_CONFIG"
            :key="config.key"
            :class="`rounded-2xl p-3 flex flex-col justify-center items-start ${config.class}`"
          >
            <p class="text-[10px] font-bold opacity-70 uppercase mb-0.5">
              {{ config.label }}
            </p>
            <div class="flex items-baseline gap-1">
              <span class="text-xl font-black">
                {{
                  formatNumber(
                    (current && (current[config.key as CardKey] as number | null)) ?? null,
                    config.digits,
                  )
                }}
              </span>
              <span class="text-xs opacity-70">{{ config.unit }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
