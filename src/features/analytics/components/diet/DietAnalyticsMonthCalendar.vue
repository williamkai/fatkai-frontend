<script setup lang="ts">
import { formatDateLocal } from '@/core/utils/date'
import type { DietAnalyticsDailyRow } from '../../types'

const props = defineProps<{
  year: number
  month: number
  daily: DietAnalyticsDailyRow[]
}>()

const today = formatDateLocal(new Date())

const selectedDateStr = ref<string | null>(null)

watch(
  () => [props.year, props.month] as const,
  () => {
    selectedDateStr.value = null
  },
)

const dailyMap = computed(() => {
  const map = new Map<string, DietAnalyticsDailyRow>()
  for (const d of props.daily) {
    map.set(d.target_date, d)
  }
  return map
})

const calendarCells = computed(() => {
  const daysInMonth = new Date(props.year, props.month, 0).getDate()
  const firstDayObj = new Date(props.year, props.month - 1, 1)
  let startDay = firstDayObj.getDay()
  startDay = startDay === 0 ? 6 : startDay - 1

  const cells: Array<{
    day: number | null
    dateStr: string
    isToday: boolean
    row: DietAnalyticsDailyRow | null
  }> = []

  for (let i = 0; i < startDay; i++) {
    cells.push({ day: null, dateStr: '', isToday: false, row: null })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${props.year}-${String(props.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({
      day: d,
      dateStr,
      isToday: dateStr === today,
      row: dailyMap.value.get(dateStr) ?? null,
    })
  }

  return cells
})

const selectedCell = computed(() => {
  if (!selectedDateStr.value) return null
  return calendarCells.value.find((c) => c.dateStr === selectedDateStr.value) ?? null
})

const fmtCal = (cal: number): string => String(Math.round(cal))

const fmtMacroLine = (row: DietAnalyticsDailyRow): string => {
  const p = Math.round(row.total_protein)
  const f = Math.round(row.total_fat)
  const c = Math.round(row.total_carbohydrates)
  return `P${p}·F${f}·C${c}`
}

const getDayTooltip = (row: DietAnalyticsDailyRow): string => {
  return [
    `熱量：${Math.round(row.total_calories)} kcal`,
    `蛋白質：${row.total_protein} g`,
    `脂肪：${row.total_fat} g`,
    `碳水：${row.total_carbohydrates} g`,
    `鈉：${Math.round(row.total_sodium)} mg`,
  ].join(' · ')
}

const handleDayClick = (cell: (typeof calendarCells.value)[number]) => {
  if (!cell.day || !cell.dateStr) return
  selectedDateStr.value = cell.dateStr
}

const getDayCellClass = (cell: (typeof calendarCells.value)[number]): string[] => {
  if (!cell.day) return ['border-transparent']
  const classes: string[] = []
  if (cell.row) {
    classes.push(
      'border border-emerald-300 dark:border-emerald-600',
      'bg-emerald-50 dark:bg-emerald-950/50',
      'h-11 sm:h-14',
    )
  } else {
    classes.push(
      'border border-dashed border-zinc-200 dark:border-zinc-600',
      'bg-zinc-50/80 dark:bg-zinc-800/50',
      'h-10 sm:h-12',
    )
  }
  if (cell.isToday) {
    classes.push('ring-2 ring-indigo-400 dark:ring-indigo-500')
  }
  if (cell.dateStr && cell.dateStr === selectedDateStr.value) {
    classes.push('ring-2 ring-indigo-600 dark:ring-indigo-400 z-[1]')
  }
  if (cell.day) {
    classes.push('cursor-pointer hover:brightness-95 dark:hover:brightness-110')
  }
  return classes
}

const getDayNumberClass = (cell: (typeof calendarCells.value)[number]): string => {
  if (cell.isToday) return 'text-indigo-600 dark:text-indigo-400'
  if (cell.row) return 'text-emerald-800 dark:text-emerald-300'
  return 'text-zinc-400 dark:text-zinc-500'
}
</script>

<template>
  <BaseCard>
    <h3 class="font-bold text-base sm:text-lg text-center mb-3">
      {{ year }} 年 {{ month }} 月 月曆
    </h3>

    <div class="grid grid-cols-7 mb-2 gap-1">
      <div
        v-for="wd in ['一', '二', '三', '四', '五', '六', '日']"
        :key="wd"
        class="text-center text-xs sm:text-sm font-bold text-gray-400 dark:text-zinc-500 uppercase"
      >
        {{ wd }}
      </div>
    </div>

    <div class="grid grid-cols-7 gap-1">
      <template v-for="(cell, idx) in calendarCells" :key="idx">
        <div
          v-if="!cell.day"
          class="relative min-w-0 rounded-lg border-transparent"
          aria-hidden="true"
        />
        <button
          v-else
          type="button"
          :aria-label="`${cell.dateStr}，${cell.row ? '有飲食紀錄' : '無飲食紀錄'}`"
          class="relative min-w-0 rounded-lg flex flex-col items-center justify-center transition-all px-0.5 py-0.5 w-full"
          :class="getDayCellClass(cell)"
          :title="cell.row ? getDayTooltip(cell.row) : undefined"
          @click="handleDayClick(cell)"
        >
          <span
            class="text-xs sm:text-sm font-mono font-bold leading-none"
            :class="getDayNumberClass(cell)"
          >
            {{ cell.day }}
          </span>

          <template v-if="cell.row">
            <span
              class="text-[10px] sm:text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 leading-none mt-0.5 truncate max-w-full"
            >
              {{ fmtCal(cell.row.total_calories) }}
            </span>
            <span
              class="text-[10px] sm:text-xs font-mono text-emerald-600/90 dark:text-emerald-400/90 leading-none truncate max-w-full"
            >
              {{ fmtMacroLine(cell.row) }}
            </span>
          </template>
        </button>
      </template>
    </div>

    <div
      class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 justify-end text-xs text-gray-400 dark:text-zinc-500"
    >
      <div class="flex items-center gap-1.5">
        <div
          class="w-3 h-3 rounded border border-emerald-300 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50"
        />
        <span>有紀錄</span>
      </div>
      <div class="flex items-center gap-1.5">
        <div
          class="w-3 h-3 rounded border border-dashed border-zinc-200 dark:border-zinc-600 bg-zinc-50/80 dark:bg-zinc-800/50"
        />
        <span>無紀錄</span>
      </div>
      <span>格內簡略顯示 · 點選日期於下方查看完整數值</span>
    </div>

    <div
      class="mt-3 pt-3 border-t border-gray-100 dark:border-zinc-700 text-sm sm:text-base min-h-[3.5rem]"
    >
      <p v-if="!selectedCell" class="text-center text-gray-400 dark:text-zinc-500">
        點選日期查看熱量與營養素
      </p>
      <p
        v-else-if="!selectedCell.row"
        class="text-center text-gray-500 dark:text-zinc-400 tabular-nums"
      >
        {{ selectedCell.dateStr }} · 此日無飲食紀錄
      </p>
      <div v-else class="space-y-2 text-center sm:text-left">
        <p class="font-bold text-gray-800 dark:text-zinc-200 tabular-nums">
          {{ selectedCell.dateStr }}
        </p>
        <div
          class="flex flex-wrap justify-center sm:justify-start gap-x-3 gap-y-1 text-gray-700 dark:text-zinc-300 tabular-nums"
        >
          <span>熱量 {{ fmtCal(selectedCell.row.total_calories) }} kcal</span>
          <span>蛋白質 {{ selectedCell.row.total_protein }} g</span>
          <span>脂肪 {{ selectedCell.row.total_fat }} g</span>
          <span>碳水 {{ selectedCell.row.total_carbohydrates }} g</span>
          <span>鈉 {{ Math.round(selectedCell.row.total_sodium) }} mg</span>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
