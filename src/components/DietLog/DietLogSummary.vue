<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeft, ArrowRight, Calendar } from '@element-plus/icons-vue'
import type { DailySummary } from '@/api/diet-log'

// 1. Props 與 Emits
const props = defineProps<{
  modelValue: string // YYYY-MM-DD
  summary: DailySummary | null
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: string): void
}>()

// 2. 日期操作邏輯
const datePickerRef = ref()

// 輔助：日期加減
const changeDate = (days: number) => {
  const current = new Date(props.modelValue)
  current.setDate(current.getDate() + days)

  // 轉回 YYYY-MM-DD 格式 (注意時區問題，這裡使用簡單字串處理保險)
  const y = current.getFullYear()
  const m = String(current.getMonth() + 1).padStart(2, '0')
  const d = String(current.getDate()).padStart(2, '0')
  emit('update:modelValue', `${y}-${m}-${d}`)
}

// 輔助：顯示更人性化的日期文字
const displayDate = computed(() => {
  const today = new Date()
  const current = new Date(props.modelValue)

  // 消除時間差異，只比對日期
  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()

  if (isSameDay(current, today)) return '今天'

  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (isSameDay(current, yesterday)) return '昨天'

  // 其他日期顯示格式：1月31日 (週六)
  const weekDay = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][current.getDay()]
  return `${current.getMonth() + 1}月${current.getDate()}日 (${weekDay})`
})

// 3. 觸發隱藏的 DatePicker
const openDatePicker = () => {
  datePickerRef.value?.handleOpen() // Element Plus 內部方法
}

// 4. 營養素設定 (將熱量獨立出來，其他放一起)
const MACROS_CONFIG = [
  {
    key: 'total_protein',
    label: '蛋白質',
    unit: 'g',
    color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  },
  {
    key: 'total_fat',
    label: '脂肪',
    unit: 'g',
    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  },
  {
    key: 'total_carbohydrates',
    label: '碳水',
    unit: 'g',
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  },
  {
    key: 'total_sodium',
    label: '鈉',
    unit: 'mg',
    color: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  },
] as const
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800 p-5 md:p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-zinc-700 relative overflow-hidden transition-all duration-300"
  >
    <div
      class="absolute top-0 right-0 w-48 h-48 bg-indigo-50 dark:bg-indigo-900/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"
    ></div>

    <div
      v-if="loading"
      class="absolute inset-0 bg-white/50 dark:bg-zinc-800/50 z-20 flex items-center justify-center backdrop-blur-sm rounded-3xl"
    >
      <div
        class="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full"
      ></div>
    </div>

    <div class="flex flex-col lg:flex-row gap-6 lg:gap-8 relative z-10">
      <div class="flex flex-col justify-between min-w-[200px]">
        <div>
          <h2 class="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">DATE</h2>

          <div
            class="flex items-center gap-2 bg-gray-50 dark:bg-zinc-900/50 p-1.5 rounded-2xl border border-gray-100 dark:border-zinc-700"
          >
            <button
              @click="changeDate(-1)"
              class="p-3 hover:bg-white dark:hover:bg-zinc-700 rounded-xl transition-all shadow-sm hover:shadow text-gray-500 dark:text-gray-400 active:scale-95"
            >
              <el-icon><ArrowLeft /></el-icon>
            </button>

            <div
              @click="openDatePicker"
              class="flex-1 text-center cursor-pointer group select-none py-1"
            >
              <p class="text-xs text-gray-400 group-hover:text-indigo-500 transition-colors">
                {{ modelValue }}
              </p>
              <h3
                class="text-lg font-black text-gray-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors flex items-center justify-center gap-2"
              >
                {{ displayDate }}
                <el-icon class="text-xs opacity-50"><Calendar /></el-icon>
              </h3>
            </div>

            <button
              @click="changeDate(1)"
              class="p-3 hover:bg-white dark:hover:bg-zinc-700 rounded-xl transition-all shadow-sm hover:shadow text-gray-500 dark:text-gray-400 active:scale-95"
            >
              <el-icon><ArrowRight /></el-icon>
            </button>
          </div>

          <div class="w-0 h-0 overflow-hidden opacity-0">
            <el-date-picker
              ref="datePickerRef"
              :model-value="modelValue"
              @update:model-value="(val: string) => emit('update:modelValue', val)"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
            />
          </div>
        </div>

        <p class="hidden lg:block text-xs text-gray-400 mt-4 leading-relaxed">
          💡 提示：點擊日期可開啟日曆，<br />左右按鈕可快速切換前後天。
        </p>
      </div>

      <div class="hidden lg:block w-px bg-gray-100 dark:bg-zinc-700 my-2"></div>

      <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          class="bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl p-5 flex flex-col justify-between border border-indigo-100 dark:border-indigo-500/30 relative overflow-hidden sm:col-span-2 md:col-span-1"
        >
          <div
            class="absolute -right-4 -top-4 w-24 h-24 bg-indigo-200 dark:bg-indigo-500/20 rounded-full blur-2xl"
          ></div>
          <div>
            <p class="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
              Calories Intake
            </p>
            <h3 class="text-3xl font-black text-indigo-600 dark:text-indigo-400">
              {{ Math.round(summary?.total_calories || 0) }}
              <span class="text-sm font-medium text-indigo-400/80">kcal</span>
            </h3>
          </div>
          <div class="mt-4">
            <div
              class="h-2 w-full bg-indigo-200 dark:bg-indigo-900/50 rounded-full overflow-hidden"
            >
              <div class="h-full bg-indigo-500 w-3/4 rounded-full"></div>
            </div>
            <p class="text-[10px] text-indigo-400 mt-1 text-right">目標設定開發中...</p>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-2 gap-3 sm:col-span-2 md:col-span-1">
          <div
            v-for="config in MACROS_CONFIG"
            :key="config.key"
            :class="`rounded-2xl p-3 flex flex-col justify-center items-start ${config.color}`"
          >
            <p class="text-[10px] font-bold opacity-70 uppercase mb-0.5">{{ config.label }}</p>
            <div class="flex items-baseline gap-1">
              <span class="text-xl font-black">
                {{ Math.round(Number(summary?.[config.key as keyof DailySummary]) || 0) }}
              </span>
              <span class="text-xs opacity-70">{{ config.unit }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 移除原本複雜的 DatePicker 樣式，因為現在它是隱藏的 */
</style>
