<script setup lang="ts">
import { addDaysToYmd, todayTpeYmd, type YmdDateRange } from '@/core/utils/date'
import type { TraineeLogDay } from '../composables/useTraineeWorkoutLogs'
import type { TraineeWorkoutSession } from '../types'
import TraineeWorkoutLogCard from './TraineeWorkoutLogCard.vue'

const props = defineProps<{
  viewMode: 'week' | 'month'
  dateRange: YmdDateRange
  logDays: TraineeLogDay[]
  isRangeIncomplete: boolean
}>()
const emit = defineEmits<{ (e: 'open', log: TraineeWorkoutSession): void }>()
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const selectedDate = ref('')
const logsByDate = computed(() => new Map(props.logDays.map((day) => [day.date, day.logs])))

watch(
  () => [props.dateRange.start, props.dateRange.end, props.viewMode],
  (): void => {
    const today = todayTpeYmd()
    selectedDate.value =
      today >= props.dateRange.start && today <= props.dateRange.end ? today : props.dateRange.start
  },
  { immediate: true },
)

interface CalendarDay {
  date: string
  label: string
  weekday: string
  logs: TraineeWorkoutSession[]
  isToday: boolean
}

const days = computed<CalendarDay[]>(() => {
  const [year, month, day] = props.dateRange.start.split('-').map(Number) as [
    number,
    number,
    number,
  ]
  const count = props.viewMode === 'week' ? 7 : new Date(year, month, 0).getDate()
  return Array.from({ length: count }, (_, index): CalendarDay => {
    const date = addDaysToYmd(props.dateRange.start, index)
    const dateObject = new Date(year, month - 1, day + index)
    return {
      date,
      label:
        props.viewMode === 'week'
          ? `${dateObject.getMonth() + 1}/${dateObject.getDate()}`
          : String(dateObject.getDate()),
      weekday: weekdays[(dateObject.getDay() + 6) % 7] ?? '',
      logs: logsByDate.value.get(date) ?? [],
      isToday: date === todayTpeYmd(),
    }
  })
})

const monthCells = computed<(CalendarDay | null)[]>(() => {
  const first = days.value[0]
  const padding = first ? weekdays.indexOf(first.weekday) : 0
  const cells: (CalendarDay | null)[] = [
    ...Array.from({ length: padding }, () => null),
    ...days.value,
  ]
  while (cells.length % 7) cells.push(null)
  return cells
})
const selectedLogs = computed<TraineeWorkoutSession[]>(
  () => logsByDate.value.get(selectedDate.value) ?? [],
)
const monthLabel = computed<string>(
  () => `${props.dateRange.start.slice(0, 4)} 年 ${Number(props.dateRange.start.slice(5, 7))} 月`,
)
const dateAriaLabel = (day: CalendarDay): string =>
  `${day.date}，${props.isRangeIncomplete ? '已載入' : ''}${day.logs.length} 筆符合搜尋的訓練紀錄`
</script>

<template>
  <div class="min-w-0 space-y-5" data-test="student-workout-calendar">
    <div
      v-if="viewMode === 'week'"
      class="rounded-3xl border border-gray-100 bg-white/70 p-2 shadow-sm dark:border-zinc-700 dark:bg-zinc-800/60"
    >
      <div
        class="flex gap-2 overflow-x-auto pb-1 md:grid md:grid-cols-7 md:pb-0"
        aria-label="選擇訓練日期"
      >
        <button
          v-for="day in days"
          :key="day.date"
          type="button"
          :aria-label="dateAriaLabel(day)"
          :aria-pressed="selectedDate === day.date"
          :data-date="day.date"
          class="flex w-20 shrink-0 flex-col items-center gap-1 rounded-2xl border-2 p-3 transition md:w-auto"
          :class="
            selectedDate === day.date
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-md'
              : 'border-transparent bg-gray-50 text-gray-500 hover:border-indigo-200 dark:bg-zinc-900 dark:text-gray-300'
          "
          @click="selectedDate = day.date"
        >
          <span class="text-[10px] font-bold"
            >週{{ day.weekday }}{{ day.isToday ? '・今天' : '' }}</span
          >
          <span class="font-mono text-lg font-black">{{ day.label }}</span>
          <span
            class="text-[10px]"
            :class="selectedDate === day.date ? 'text-indigo-100' : 'text-gray-400'"
            >{{ isRangeIncomplete && !day.logs.length ? '待確認' : `${day.logs.length} 筆` }}</span
          >
        </button>
      </div>
    </div>

    <div
      v-else
      class="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-700 dark:bg-zinc-800"
      data-test="student-month-calendar"
    >
      <h3 class="mb-4 text-center text-lg font-black text-gray-800 dark:text-white">
        {{ monthLabel }}
      </h3>
      <div class="mb-2 grid grid-cols-7 gap-1">
        <span
          v-for="weekday in weekdays"
          :key="weekday"
          class="text-center text-xs font-bold text-gray-400"
          >{{ weekday }}</span
        >
      </div>
      <div class="grid grid-cols-7 gap-1.5">
        <template v-for="(day, index) in monthCells" :key="day?.date ?? `pad-${index}`">
          <div v-if="!day" aria-hidden="true" />
          <button
            v-else
            type="button"
            :data-date="day.date"
            :aria-label="dateAriaLabel(day)"
            :aria-pressed="selectedDate === day.date"
            class="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border py-2.5 transition sm:py-3"
            :class="[
              selectedDate === day.date
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-md'
                : day.logs.length
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                  : 'border-dashed border-gray-200 bg-gray-50 text-gray-400 dark:border-zinc-700 dark:bg-zinc-900/50',
              day.isToday ? 'ring-2 ring-indigo-300 ring-offset-1 dark:ring-offset-zinc-800' : '',
            ]"
            @click="selectedDate = day.date"
          >
            <span class="font-mono text-sm font-bold">{{ day.label }}</span>
            <div class="flex h-1 gap-0.5" aria-hidden="true">
              <span
                v-for="n in Math.min(day.logs.length, 3)"
                :key="n"
                class="h-1 w-1 rounded-full"
                :class="selectedDate === day.date ? 'bg-white' : 'bg-indigo-500'"
              />
            </div>
          </button>
        </template>
      </div>
      <p class="mt-4 text-center text-xs text-gray-400">
        色塊代表有符合搜尋的紀錄，點選日期查看當天訓練
      </p>
    </div>

    <div
      v-if="viewMode === 'week'"
      class="hidden grid-cols-7 items-start gap-2 md:grid"
      data-test="student-week-board"
    >
      <div v-for="day in days" :key="day.date" class="min-w-0 space-y-2">
        <TraineeWorkoutLogCard
          v-for="log in day.logs"
          :key="log.id"
          :log="log"
          compact
          @open="emit('open', $event)"
        />
        <p
          v-if="!day.logs.length"
          class="rounded-2xl border border-dashed border-gray-200 py-8 text-center text-xs text-gray-400 dark:border-zinc-700"
        >
          {{ isRangeIncomplete ? '尚未載入' : '沒有紀錄' }}
        </p>
      </div>
    </div>

    <section
      class="space-y-3"
      :class="viewMode === 'week' ? 'md:hidden' : ''"
      data-test="student-selected-day"
    >
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200">
          {{ selectedDate }} 的訓練
        </h3>
        <span class="text-xs text-gray-400"
          >{{ isRangeIncomplete ? '已載入' : '共' }} {{ selectedLogs.length }} 筆</span
        >
      </div>
      <div v-if="selectedLogs.length" class="grid gap-3 sm:grid-cols-2">
        <TraineeWorkoutLogCard
          v-for="log in selectedLogs"
          :key="log.id"
          :log="log"
          @open="emit('open', $event)"
        />
      </div>
      <div
        v-else
        class="rounded-3xl border border-dashed border-gray-200 bg-white/60 px-4 py-10 text-center dark:border-zinc-700 dark:bg-zinc-800/40"
      >
        <span aria-hidden="true" class="text-4xl">{{ isRangeIncomplete ? '📅' : '☕' }}</span>
        <p class="mt-3 text-sm font-bold text-gray-700 dark:text-gray-200">
          {{ isRangeIncomplete ? '此日資料可能尚未載入' : '此日沒有符合搜尋的訓練紀錄' }}
        </p>
        <p class="mt-1 text-xs text-gray-400">
          {{ isRangeIncomplete ? '請改用自訂範圍查詢此日' : '可以選擇其他日期，或調整搜尋條件' }}
        </p>
      </div>
    </section>
  </div>
</template>
