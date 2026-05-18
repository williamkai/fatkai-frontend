<script setup lang="ts">
import type { DietAnalyticsMonthBucket } from '../../types'
import type { MonthInRange } from '../../utils/dietAnalyticsRange'

interface SelectedMonth {
  year: number
  month: number
}

const ALL_CHIP_LABEL = '全部'

const CHIP_BASE_CLASS =
  'min-h-11 shrink-0 snap-start px-4 rounded-xl border-2 text-sm sm:text-base font-bold transition-all duration-200'

const props = defineProps<{
  byMonth: DietAnalyticsMonthBucket[]
  selectedMonth: SelectedMonth | null
  monthsInRange: MonthInRange[]
  spansMultipleYears: boolean
  queryStartDate: string
  queryEndDate: string
}>()

const emit = defineEmits<{
  (e: 'select', year: number, month: number): void
  (e: 'clear'): void
}>()

const isAllSelected = computed(() => props.selectedMonth === null)

const monthBucketMap = computed(() => {
  const map = new Map<string, DietAnalyticsMonthBucket>()
  for (const bucket of props.byMonth) {
    map.set(`${bucket.year}-${bucket.month}`, bucket)
  }
  return map
})

const getMonthBucket = (item: MonthInRange): DietAnalyticsMonthBucket | undefined => {
  return monthBucketMap.value.get(item.key)
}

const hasRecord = (item: MonthInRange): boolean => {
  const bucket = getMonthBucket(item)
  return bucket !== undefined && bucket.logged_day_count > 0
}

const isMonthSelected = (item: MonthInRange): boolean => {
  return props.selectedMonth?.year === item.year && props.selectedMonth?.month === item.month
}

const getMonthChipLabel = (item: MonthInRange): string => {
  if (props.spansMultipleYears) {
    const yy = String(item.year).slice(-2)
    return `${yy}年${item.month}月`
  }
  return item.label
}

const getActiveChipClass = (): string =>
  'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200 dark:shadow-none'

const getInactiveChipClass = (): string =>
  'bg-white dark:bg-zinc-900 border-transparent text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer'

const getDisabledChipClass = (): string[] => [
  'opacity-40 cursor-not-allowed',
  'bg-zinc-100 dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-600 text-gray-500 dark:text-zinc-500',
]

const getMonthChipClass = (item: MonthInRange): string[] => {
  if (!hasRecord(item)) return getDisabledChipClass()
  if (isMonthSelected(item)) return [getActiveChipClass()]
  return [getInactiveChipClass()]
}

const handleMonthClick = (item: MonthInRange) => {
  if (!hasRecord(item)) return
  if (isMonthSelected(item)) {
    emit('clear')
  } else {
    emit('select', item.year, item.month)
  }
}
</script>

<template>
  <div
    class="min-w-0 w-full max-w-full bg-white/60 dark:bg-zinc-800/60 backdrop-blur-md p-3 rounded-3xl shadow-sm border border-white/20 dark:border-zinc-700/50"
  >
    <div class="month-strip-track month-strip-scroll flex flex-nowrap gap-2 pb-1">
      <button
        type="button"
        :class="[
          CHIP_BASE_CLASS,
          isAllSelected ? getActiveChipClass() : getInactiveChipClass(),
        ]"
        @click="emit('clear')"
      >
        {{ ALL_CHIP_LABEL }}
      </button>

      <button
        v-for="item in monthsInRange"
        :key="item.key"
        type="button"
        :disabled="!hasRecord(item)"
        :class="[CHIP_BASE_CLASS, ...getMonthChipClass(item)]"
        @click="handleMonthClick(item)"
      >
        {{ getMonthChipLabel(item) }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.month-strip-scroll {
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-behavior: smooth;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
  scrollbar-color: rgb(129 140 248 / 0.5) transparent;
}

.month-strip-scroll::-webkit-scrollbar {
  height: 6px;
}

.month-strip-scroll::-webkit-scrollbar-thumb {
  border-radius: 9999px;
  background-color: rgb(129 140 248 / 0.45);
}

.month-strip-scroll::-webkit-scrollbar-track {
  background: transparent;
}
</style>
