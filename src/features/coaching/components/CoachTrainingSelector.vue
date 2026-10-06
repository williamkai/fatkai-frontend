<script setup lang="ts">
import { WEEKDAY_SHORT_LABEL } from '../constants'
import { useCoachTrainingSelector } from '../composables/useCoachTrainingSelector'
import type { MyTrainingEntry, WorkoutDraft } from '../types'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', draft: WorkoutDraft): void
}>()

const {
  isLoading,
  isPickingDraft,
  loadFailed,
  days,
  selectedDate,
  importableEntries,
  fetchWeek,
  selectDate,
  shiftWeek,
  pickEntry,
} = useCoachTrainingSelector(toRef(props, 'visible'))

const close = (): void => emit('update:visible', false)

const handleSelect = async (entry: MyTrainingEntry): Promise<void> => {
  const draft = await pickEntry(entry)
  if (!draft) return
  emit('select', draft)
  emit('update:visible', false)
}

const dayLabel = (date: string): string => date.slice(5).replace('-', '/')
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="close"
    title="教練課表"
    direction="btt"
    size="85%"
    :with-header="false"
    append-to-body
    class="w-full! md:w-125! left-auto! right-0! rounded-tl-3xl! rounded-l-2xl! no-header-drawer bg-gray-50! dark:bg-zinc-950!"
  >
    <div class="flex flex-col h-full bg-gray-50 text-gray-800 dark:bg-zinc-950 dark:text-zinc-100">
      <div
        class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 z-20"
      >
        <div class="flex items-center justify-between px-4 h-14">
          <button
            type="button"
            aria-label="關閉教練課表選擇"
            @click="close"
            class="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <el-icon class="text-xl text-gray-500"><i-ep-close /></el-icon>
          </button>
          <h2 class="font-bold text-lg dark:text-white flex items-center gap-2">
            <el-icon><i-ep-notebook /></el-icon> 教練課表
          </h2>
          <div class="w-8"></div>
        </div>

        <div class="flex items-center gap-1 px-2 pb-3">
          <button
            type="button"
            aria-label="上一週"
            data-test="coach-prev-week"
            class="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800"
            @click="shiftWeek(-1)"
          >
            <el-icon><i-ep-arrow-left /></el-icon>
          </button>
          <div class="flex-1 grid grid-cols-7 gap-1">
            <button
              v-for="day in days"
              :key="day.training_date"
              type="button"
              data-test="coach-day"
              :aria-pressed="day.training_date === selectedDate"
              :class="[
                'rounded-xl py-1.5 text-center transition-colors',
                day.training_date === selectedDate
                  ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                  : 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-300',
              ]"
              @click="selectDate(day.training_date)"
            >
              <span class="block text-[10px] opacity-80">{{
                WEEKDAY_SHORT_LABEL[day.weekday]
              }}</span>
              <span class="block text-xs font-bold">{{ dayLabel(day.training_date) }}</span>
            </button>
          </div>
          <button
            type="button"
            aria-label="下一週"
            data-test="coach-next-week"
            class="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800"
            @click="shiftWeek(1)"
          >
            <el-icon><i-ep-arrow-right /></el-icon>
          </button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-12 space-y-4">
          <div
            class="animate-spin w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 dark:border-indigo-900 dark:border-t-indigo-400 rounded-full"
          ></div>
          <p class="text-xs text-gray-400 animate-pulse">讀取教練課表中...</p>
        </div>

        <BaseEmptyState
          v-else-if="loadFailed"
          title="載入失敗"
          description="暫時無法取得教練課表，請稍後重試"
          action-label="重新載入"
          @action="fetchWeek"
        />

        <div v-else-if="importableEntries.length > 0" class="space-y-3">
          <button
            v-for="entry in importableEntries"
            :key="entry.relationship_id"
            type="button"
            data-test="coach-entry"
            :disabled="isPickingDraft"
            class="w-full text-left rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-4 hover:border-indigo-500 active:scale-[0.98] transition-all disabled:opacity-60"
            @click="handleSelect(entry)"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-gray-500 dark:text-gray-400">
                {{ entry.coach.nickname || '教練' }}
              </span>
              <span
                v-if="entry.source === 'override'"
                class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300"
              >
                指定日期安排
              </span>
            </div>
            <p class="font-bold mt-1 dark:text-white">{{ entry.title || '教練課表' }}</p>
            <p v-if="entry.note" class="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {{ entry.note }}
            </p>
            <p class="text-xs text-gray-400 mt-2">{{ entry.sets.length }} 組</p>
          </button>
        </div>

        <div v-else class="text-center py-12 text-gray-400">
          <p class="text-4xl mb-4 grayscale opacity-50">🛌</p>
          <p class="font-bold">這天沒有教練安排的訓練</p>
          <p class="text-xs mt-1">可以切換其他天，或休息一下</p>
        </div>
      </div>
    </div>
  </el-drawer>
</template>
