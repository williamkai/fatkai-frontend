<script setup lang="ts">
import { formatDateLocal, todayTpeYmd } from '@/core/utils/date'

import type { WorkoutDraft } from '@/features/coaching/types'
import type { ExerciseItem } from '@/features/exercise-library/types'
import { unlockRestAlertAudio } from '../utils/restAlertSound'
import type { CreateWorkoutLogData, WorkoutLogItem, SessionSet } from '../types'

const props = defineProps<{
  visible: boolean
  recordDate: string
  editData?: WorkoutLogItem | null
  defaultTitle?: string
  isSubmitting?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'submit', data: CreateWorkoutLogData): void
}>()

const {
  title,
  note,
  activeExercises,
  mode,
  manualDate,
  manualStartTime,
  manualEndTime,
  liveDuration,
  liveStartTime,
  addExercise,
  addSet,
  removeSet,
  removeExercise,
  loadFromLog,
  importFromHistory,
  importFromCoachDraft,
  startTimer,
  stopTimer,
  resetSession,
  preparePayload,
  totalSetCount,
  isSetsFull,
} = useWorkoutSession()

const { restAlertMode, setRestAlertMode } = useRestAlertPreference()

const restAlertModeModel = computed({
  get: () => restAlertMode.value,
  set: (mode) => setRestAlertMode(mode),
})

const {
  isRunning: isResting,
  formattedTime: restTimeStr,
  startRest,
  stopRest,
  addTime,
  progress: restProgress,
  totalTime,
} = useRestTimer({
  getAlertMode: () => restAlertMode.value,
})

const defaultRestSeconds = ref(90)
const currentRestingSet = ref<SessionSet | null>(null)

const handleStartRest = (set: SessionSet): void => {
  void unlockRestAlertAudio()
  currentRestingSet.value = set
  const duration = defaultRestSeconds.value
  startRest(duration)
  set.rest_seconds = duration
}
const handleAdjustRestTime = (seconds: number): void => {
  addTime(seconds)
  if (currentRestingSet.value) {
    currentRestingSet.value.rest_seconds = totalTime.value
  }
}

const showExerciseSelector = ref(false)
const showHistorySelector = ref(false)
const showCoachSelector = ref(false)

watch(
  () => props.visible,
  (isOpen) => {
    if (isOpen) {
      currentRestingSet.value = null

      if (props.editData) {
        mode.value = 'edit'
        stopTimer()
        void loadFromLog(props.editData)

        const start = new Date(props.editData.start_time)
        const end = props.editData.end_time ? new Date(props.editData.end_time) : new Date()

        manualDate.value = formatDateLocal(start)
        manualStartTime.value = start.toTimeString().slice(0, 5)
        manualEndTime.value = end.toTimeString().slice(0, 5)
      } else {
        resetSession()
        title.value = props.defaultTitle || '日常訓練'

        const todayStr = todayTpeYmd()
        const targetDate = props.recordDate || todayStr
        const isPastOrFuture = targetDate !== todayStr

        if (isPastOrFuture) {
          mode.value = 'manual'
          manualDate.value = targetDate
          manualStartTime.value = '12:00'
          manualEndTime.value = '13:00'
        } else {
          mode.value = 'live'
          startTimer()
          manualDate.value = todayStr
        }
      }
    } else {
      stopTimer()
      stopRest()
    }
  },
)

const toggleMode = (): void => {
  if (mode.value === 'live') {
    stopTimer()
    mode.value = 'manual'
    const now = new Date()
    manualDate.value = formatDateLocal(now)
    const start = liveStartTime.value || now
    manualStartTime.value = start.toTimeString().slice(0, 5)
    manualEndTime.value = now.toTimeString().slice(0, 5)
  } else if (mode.value === 'manual') {
    mode.value = 'live'
    liveStartTime.value = new Date()
    liveDuration.value = 0
    startTimer()
  }
}

const handleAddExercise = (ex: ExerciseItem): void => {
  addExercise(ex)
  showExerciseSelector.value = false
}

const handleImportHistory = (log: WorkoutLogItem): void => {
  void importFromHistory(log)
  showHistorySelector.value = false
}

const handleImportCoachDraft = (draft: WorkoutDraft): void => {
  importFromCoachDraft(draft)
  showCoachSelector.value = false
}

const handleSubmit = (): void => {
  const payload = preparePayload()
  if (!payload) return

  stopTimer()
  stopRest()

  emit('submit', payload)
}

watch(
  () => props.isSubmitting,
  (submitting, wasSubmitting) => {
    if (wasSubmitting && !submitting && props.visible && mode.value === 'live') {
      startTimer()
    }
  },
)

const handleClose = (): void => emit('update:visible', false)
</script>

<template>
  <el-drawer
    :model-value="visible"
    direction="rtl"
    size="100%"
    :with-header="false"
    :show-close="false"
    destroy-on-close
    class="w-full! md:w-125! rounded-l-2xl! no-header-drawer bg-gray-50! dark:bg-zinc-950!"
    @close="handleClose"
  >
    <div class="h-full flex flex-col bg-gray-50 dark:bg-zinc-950 relative">
      <SessionHeader
        :mode="mode"
        :live-duration="liveDuration"
        :manual-date="manualDate"
        :total-set-count="totalSetCount"
        :is-submitting="isSubmitting"
        @close="handleClose"
        @submit="handleSubmit"
      />

      <div class="flex-1 overflow-y-auto p-4 space-y-6 pb-32 custom-scrollbar">
        <SessionBasicInfo
          v-model:title="title"
          v-model:note="note"
          v-model:default-rest="defaultRestSeconds"
          v-model:rest-alert-mode="restAlertModeModel"
          v-model:date="manualDate"
          v-model:start-time="manualStartTime"
          v-model:end-time="manualEndTime"
          :mode="mode"
          @toggle-mode="toggleMode"
        />

        <WorkoutSessionExercise
          v-for="(exercise, index) in activeExercises"
          :key="exercise._tempId"
          :exercise="exercise"
          :index="index"
          :disable-add-set="isSetsFull"
          @remove-exercise="removeExercise(index)"
          @start-rest="handleStartRest"
          @add-set="addSet(index)"
          @remove-set="(setIdx: number) => removeSet(index, setIdx)"
        />

        <div v-if="activeExercises.length === 0" class="py-12 text-center text-gray-400">
          <div class="text-4xl mb-2 opacity-30">🏋️</div>
          <p>尚未加入任何動作</p>
          <p v-if="mode === 'live'" class="text-xs mt-2 opacity-60">計時中...</p>
        </div>

        <div class="grid grid-cols-3 gap-2 sm:gap-3">
          <button
            type="button"
            @click="showHistorySelector = true"
            class="min-w-0 px-1 py-3 sm:py-4 text-xs sm:text-base whitespace-nowrap rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-100 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-all flex items-center justify-center gap-1 sm:gap-2 active:scale-[0.98]"
          >
            <el-icon class="shrink-0"><i-ep-download /></el-icon>
            <span>匯入紀錄</span>
          </button>

          <button
            type="button"
            data-test="open-coach-selector"
            @click="showCoachSelector = true"
            class="min-w-0 px-1 py-3 sm:py-4 text-xs sm:text-base whitespace-nowrap rounded-2xl bg-orange-50 dark:bg-orange-900/20 border-2 border-orange-100 dark:border-orange-900/50 text-orange-600 dark:text-orange-400 font-bold hover:bg-orange-100 dark:hover:bg-orange-900/40 transition-all flex items-center justify-center gap-1 sm:gap-2 active:scale-[0.98]"
          >
            <el-icon class="shrink-0"><i-ep-notebook /></el-icon>
            <span>教練課表</span>
          </button>

          <button
            type="button"
            @click="showExerciseSelector = true"
            class="min-w-0 px-1 py-3 sm:py-4 text-xs sm:text-base whitespace-nowrap rounded-2xl bg-gray-100 dark:bg-zinc-800 border-2 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-gray-300 font-bold hover:bg-gray-200 dark:hover:bg-zinc-700/80 transition-all flex items-center justify-center gap-1 sm:gap-2 active:scale-[0.98]"
          >
            <el-icon class="shrink-0"><i-ep-plus /></el-icon>
            <span>新增動作</span>
          </button>
        </div>
      </div>

      <transition name="slide-up">
        <div
          v-if="isResting"
          role="timer"
          aria-label="組休剩餘時間"
          class="absolute bottom-0 left-0 right-0 bg-gray-900 text-white p-3 sm:p-4 rounded-t-3xl shadow-2xl z-30 flex items-center justify-between gap-2 border-t border-gray-700"
        >
          <div
            class="absolute inset-0 bg-indigo-600/20 z-0 pointer-events-none origin-left transition-transform duration-1000 ease-linear"
            :style="{ transform: `scaleX(${restProgress / 100})` }"
          ></div>
          <div class="relative z-10 flex items-center gap-2 sm:gap-4 min-w-0">
            <div
              class="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest shrink-0"
            >
              Resting
            </div>
            <div class="text-xl sm:text-3xl font-black font-mono shrink-0">{{ restTimeStr }}</div>
          </div>
          <div class="relative z-10 flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              @click="handleAdjustRestTime(30)"
              class="px-2 sm:px-3 py-1 bg-gray-700 rounded-lg text-[10px] sm:text-xs font-bold"
            >
              +30s
            </button>
            <button
              type="button"
              @click="handleAdjustRestTime(-10)"
              class="px-2 sm:px-3 py-1 bg-gray-700 rounded-lg text-[10px] sm:text-xs font-bold"
            >
              -10s
            </button>
            <button
              type="button"
              aria-label="停止組休計時"
              @click="stopRest"
              class="w-8 h-8 sm:w-10 sm:h-10 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-600 transition shadow-lg ml-1 sm:ml-2 shrink-0"
            >
              <el-icon><i-ep-close /></el-icon>
            </button>
          </div>
        </div>
      </transition>

      <ExerciseSelectorDrawer v-model:visible="showExerciseSelector" @select="handleAddExercise" />
      <WorkoutHistorySelector v-model:visible="showHistorySelector" @select="handleImportHistory" />
      <CoachTrainingSelector v-model:visible="showCoachSelector" @select="handleImportCoachDraft" />
    </div>
  </el-drawer>
</template>

<style scoped>
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease;
}
.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}
</style>
