<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'

import type { WorkoutLogItem } from '../types'

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'select-log', log: WorkoutLogItem): void
  (e: 'add-log', date: string): void
  (e: 'delete', id: number): void
}>()

const { today } = useReactiveToday()

/**
 * 依台北曆日（與後端範圍篩選一致）建立訓練紀錄索引。
 *
 * props.logs 每次變動時只掃描一次，月份日期格與已選日期
 * 都直接透過 Map 取得紀錄。
 */
const logsByLocalDate = computed(() => {
  const index = new Map<string, WorkoutLogItem[]>()

  for (const log of props.logs) {
    const dateKey = toTpeCalendarDateYmd(log.start_time)

    if (!dateKey) continue

    const dateLogs = index.get(dateKey)

    if (dateLogs) {
      dateLogs.push(log)
    } else {
      index.set(dateKey, [log])
    }
  }

  return index
})

/** 切換月份時：若 anchor 含今天則選今天，否則選該月 1 日 */
function getDefaultSelectedDate(anchor: Date): string {
  const year = anchor.getFullYear()
  const month = anchor.getMonth() + 1
  const [todayYear, todayMonth] = today.value.split('-').map(Number)

  if (todayYear === year && todayMonth === month) {
    return today.value
  }

  return `${year}-${String(month).padStart(2, '0')}-01`
}

const selectedDate = ref(getDefaultSelectedDate(props.anchorDate))

watch(
  () => props.anchorDate,
  (anchor) => {
    selectedDate.value = getDefaultSelectedDate(anchor)
  },
)

const calendarData = computed(() => {
  const year = props.anchorDate.getFullYear()
  const month = props.anchorDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayObj = new Date(year, month, 1)

  let startDay = firstDayObj.getDay()

  startDay = startDay === 0 ? 6 : startDay - 1

  const days = []

  for (let i = 0; i < startDay; i++) {
    days.push({
      day: 0,
      fullDate: '',
      logs: [] as WorkoutLogItem[],
      isToday: false,
      isSelected: false,
    })
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

    days.push({
      day,
      fullDate: dateStr,
      logs: logsByLocalDate.value.get(dateStr) ?? [],
      isToday: dateStr === today.value,
      isSelected: selectedDate.value === dateStr,
    })
  }

  return days
})

const selectedDayLogs = computed(() => {
  return logsByLocalDate.value.get(selectedDate.value) ?? []
})

const handleDateClick = (dateStr: string): void => {
  if (!dateStr) return

  selectedDate.value = dateStr
}

const getDayCellClass = (cell: (typeof calendarData.value)[number]): string[] => {
  if (!cell.day) return ['border-transparent']

  const classes: string[] = []

  if (cell.logs.length > 0) {
    classes.push(
      'border border-indigo-300 dark:border-indigo-600',
      'bg-indigo-50 dark:bg-indigo-950/50',
      'h-11 sm:h-12',
    )
  } else {
    classes.push(
      'border border-dashed border-zinc-200 dark:border-zinc-600',
      'bg-zinc-50/80 dark:bg-zinc-800/50',
      'h-10 sm:h-11',
    )
  }

  if (cell.isToday) {
    classes.push('ring-2 ring-indigo-400 dark:ring-indigo-500')
  }

  if (cell.isSelected) {
    classes.push('ring-2 ring-indigo-600 dark:ring-indigo-400 z-[1]')
  }

  classes.push('cursor-pointer hover:brightness-95 dark:hover:brightness-110')

  return classes
}

const getDayNumberClass = (cell: (typeof calendarData.value)[number]): string => {
  if (cell.isToday) {
    return 'text-indigo-600 dark:text-indigo-400'
  }

  if (cell.logs.length > 0) {
    return 'text-indigo-800 dark:text-indigo-300'
  }

  return 'text-zinc-400 dark:text-zinc-500'
}

const monthLabel = computed(() => {
  const year = props.anchorDate.getFullYear()
  const month = props.anchorDate.getMonth() + 1

  return `${year} 年 ${month} 月`
})

const weekDays = ['一', '二', '三', '四', '五', '六', '日']
</script>

<template>
  <BaseCard>
    <h3 class="font-bold text-base sm:text-lg text-center mb-3">{{ monthLabel }} 月曆</h3>

    <div class="grid grid-cols-7 mb-2 gap-1">
      <div
        v-for="weekDay in weekDays"
        :key="weekDay"
        class="text-center text-xs sm:text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase"
      >
        {{ weekDay }}
      </div>
    </div>

    <div class="grid grid-cols-7 gap-1">
      <template v-for="(cell, index) in calendarData" :key="cell.fullDate || `pad-${index}`">
        <div
          v-if="!cell.day"
          class="relative min-w-0 rounded-lg border-transparent"
          aria-hidden="true"
        />

        <button
          v-else
          type="button"
          :aria-label="`${cell.fullDate}，${cell.logs.length} 筆訓練紀錄`"
          :aria-pressed="cell.isSelected"
          class="relative min-w-0 rounded-lg flex flex-col items-center justify-center transition-all px-0.5 py-0.5 w-full"
          :class="getDayCellClass(cell)"
          @click="handleDateClick(cell.fullDate)"
        >
          <span
            class="text-xs sm:text-sm font-mono font-bold leading-none"
            :class="getDayNumberClass(cell)"
          >
            {{ cell.day }}
          </span>

          <div v-if="cell.logs.length" class="mt-0.5 flex flex-wrap gap-0.5 justify-center px-0.5">
            <div
              v-for="log in cell.logs.slice(0, 3)"
              :key="log.id"
              aria-hidden="true"
              class="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-indigo-500"
            />

            <div
              v-if="cell.logs.length > 3"
              aria-hidden="true"
              class="w-1 h-1 bg-gray-300 rounded-full"
            />
          </div>
        </button>
      </template>
    </div>

    <div
      class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 justify-end text-xs text-gray-400 dark:text-zinc-500"
    >
      <div class="flex items-center gap-1.5">
        <div
          class="w-3 h-3 rounded border border-indigo-300 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50"
        />
        <span>有紀錄</span>
      </div>

      <div class="flex items-center gap-1.5">
        <div
          class="w-3 h-3 rounded border border-dashed border-zinc-200 dark:border-zinc-600 bg-zinc-50/80 dark:bg-zinc-800/50"
        />
        <span>無紀錄</span>
      </div>

      <span>點選日期於下方查看訓練詳情</span>
    </div>

    <WorkoutLogDayDetail
      :date="selectedDate"
      :logs="selectedDayLogs"
      @edit="emit('select-log', $event)"
      @delete="emit('delete', $event)"
      @add="emit('add-log', $event)"
    />
  </BaseCard>
</template>
