<script setup lang="ts">
import { formatDateLocal, formatUtcIsoToLocalYmd } from '@/core/utils/date'

import type { WorkoutLogItem } from '../types'

const props = defineProps<{
  logs: WorkoutLogItem[]
  anchorDate: Date
}>()

const emit = defineEmits<{
  (e: 'edit', log: WorkoutLogItem): void
  (e: 'delete', id: number): void
  (e: 'quick-create', dateStr: string, title?: string): void
}>()

const getDefaultSelectedDate = (anchor: Date): string => {
  const startOfWeek = new Date(anchor)
  const day = startOfWeek.getDay()
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1)
  startOfWeek.setDate(diff)

  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 6)
  const today = formatDateLocal(new Date())
  const start = formatDateLocal(startOfWeek)
  const end = formatDateLocal(endOfWeek)
  return today >= start && today <= end ? today : start
}

const selectedDateStr = ref(getDefaultSelectedDate(props.anchorDate))

/**
 * 依使用者本地曆日建立訓練紀錄索引。
 *
 * props.logs 每次變動時只掃描一次，日期格之後直接透過 Map 查詢，
 * 避免每週 7 天各自對完整 logs 執行 filter。
 */
const logsByLocalDate = computed(() => {
  const index = new Map<string, WorkoutLogItem[]>()

  for (const log of props.logs) {
    const dateKey = formatUtcIsoToLocalYmd(log.start_time)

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

watch(
  () => props.anchorDate,
  (newAnchor) => {
    selectedDateStr.value = getDefaultSelectedDate(newAnchor)
  },
)

const weeklyData = computed(() => {
  const startOfWeek = new Date(props.anchorDate)
  const day = startOfWeek.getDay()
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1)

  startOfWeek.setDate(diff)

  const days = []

  for (let i = 0; i < 7; i++) {
    const current = new Date(startOfWeek)

    current.setDate(startOfWeek.getDate() + i)

    const dateStr = formatDateLocal(current)
    const dayLogs = logsByLocalDate.value.get(dateStr) ?? []
    const isToday = dateStr === formatDateLocal(new Date())

    days.push({
      dateStr,
      dayName: ['週一', '週二', '週三', '週四', '週五', '週六', '週日'][i],
      dateLabel: `${current.getMonth() + 1}/${current.getDate()}`,
      logs: dayLogs,
      isToday,
    })
  }

  return days
})

const selectedDayData = computed(() => {
  const found = weeklyData.value.find((day) => day.dateStr === selectedDateStr.value)

  return found ?? weeklyData.value[0] ?? null
})

const quickTags = ['胸部訓練', '背部訓練', '腿部訓練', '肩部訓練', '手臂訓練', '核心/有氧']

const handleDayClick = (dateStr: string): void => {
  selectedDateStr.value = dateStr
}
</script>

<template>
  <div class="space-y-6">
    <div
      class="bg-white/60 dark:bg-zinc-800/60 backdrop-blur-md p-2 rounded-3xl shadow-sm border border-white/20 dark:border-zinc-700/50"
    >
      <div class="flex md:grid md:grid-cols-7 gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
        <button
          v-for="day in weeklyData"
          :key="day.dateStr"
          type="button"
          :aria-label="`${day.dateStr}，${day.logs.length} 筆訓練紀錄`"
          :aria-pressed="selectedDateStr === day.dateStr"
          class="flex-none w-20 md:w-auto p-3 rounded-2xl cursor-pointer transition-all duration-300 flex flex-col items-center gap-1 border-2"
          :class="[
            selectedDateStr === day.dateStr
              ? 'bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-200 dark:shadow-none'
              : 'bg-white dark:bg-zinc-900 border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800',
            day.isToday && selectedDateStr !== day.dateStr
              ? 'ring-2 ring-indigo-100 dark:ring-indigo-900'
              : '',
          ]"
          @click="handleDayClick(day.dateStr)"
        >
          <span
            class="text-[10px] font-bold uppercase tracking-widest"
            :class="selectedDateStr === day.dateStr ? 'text-indigo-100' : 'text-gray-400'"
          >
            {{ day.dayName }}
          </span>

          <span
            class="text-lg font-black font-mono"
            :class="
              selectedDateStr === day.dateStr ? 'text-white' : 'text-gray-700 dark:text-gray-200'
            "
          >
            {{ day.dateLabel }}
          </span>

          <div class="flex gap-0.5 mt-1 h-1">
            <div
              v-for="n in Math.min(day.logs.length, 3)"
              :key="n"
              class="w-1 h-1 rounded-full"
              :class="selectedDateStr === day.dateStr ? 'bg-white' : 'bg-indigo-400'"
            />
          </div>
        </button>
      </div>
    </div>

    <div class="hidden md:grid grid-cols-7 gap-4 items-start">
      <div v-for="day in weeklyData" :key="day.dateStr" class="flex flex-col gap-3">
        <ul class="space-y-2">
          <li v-for="log in day.logs" :key="log.id">
            <WorkoutLogCard
              :log="log"
              @click="emit('edit', log)"
              @delete="emit('delete', log.id)"
            />
          </li>

          <li>
            <button
              type="button"
              :aria-label="`在 ${day.dateStr} 新增訓練`"
              class="w-full h-24 rounded-2xl border-2 border-dashed border-gray-100 dark:border-zinc-800 hover:border-indigo-200 dark:hover:border-indigo-700 bg-gray-50/30 dark:bg-zinc-900/30 transition-all flex flex-col items-center justify-center gap-1 group"
              @click="emit('quick-create', day.dateStr, '日常訓練')"
            >
              <el-icon class="text-gray-300 group-hover:text-indigo-400 transition-colors">
                <i-ep-plus />
              </el-icon>

              <span class="text-[10px] font-bold text-gray-300 group-hover:text-indigo-400">
                ADD
              </span>
            </button>
          </li>
        </ul>
      </div>
    </div>

    <div class="md:hidden space-y-4">
      <div v-if="selectedDayData?.logs.length" class="space-y-3">
        <div class="flex items-center justify-between px-2">
          <h3 class="font-bold text-gray-400 text-xs uppercase tracking-widest">當日紀錄</h3>

          <button
            type="button"
            :aria-label="`在 ${selectedDateStr} 新增訓練`"
            class="text-indigo-600 text-xs font-bold"
            @click="emit('quick-create', selectedDateStr, '日常訓練')"
          >
            + 新增
          </button>
        </div>

        <ul class="space-y-3">
          <li v-for="log in selectedDayData.logs" :key="log.id">
            <WorkoutLogCard
              :log="log"
              @click="emit('edit', log)"
              @delete="emit('delete', log.id)"
            />
          </li>
        </ul>
      </div>

      <div
        v-else
        class="py-16 text-center bg-white dark:bg-zinc-800 rounded-3xl border border-dashed border-gray-100 dark:border-zinc-700 shadow-sm relative overflow-hidden group"
      >
        <div
          aria-hidden="true"
          class="absolute -right-4 -top-4 w-24 h-24 bg-indigo-50 dark:bg-indigo-900/10 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity"
        />

        <div class="relative z-10">
          <div
            class="text-6xl mb-4 transform group-hover:scale-110 transition-transform duration-500 cursor-default select-none"
          >
            ☕
          </div>

          <h3 class="text-gray-900 dark:text-white font-black text-lg mb-1">
            休息是為了走更長遠的路
          </h3>

          <p class="text-[10px] text-gray-400 uppercase tracking-[0.2em] font-bold">
            RECHARGE &amp; RECOVERY
          </p>

          <div class="mt-8 flex flex-wrap justify-center gap-2 px-6">
            <button
              v-for="tag in quickTags"
              :key="tag"
              type="button"
              class="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold active:scale-95 transition-all border border-indigo-100 dark:border-transparent hover:bg-indigo-100"
              @click="emit('quick-create', selectedDateStr, tag)"
            >
              + {{ tag.split(' ')[0] }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}

.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>
