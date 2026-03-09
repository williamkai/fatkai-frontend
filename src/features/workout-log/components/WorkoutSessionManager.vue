<script setup lang="ts">
import { formatDateLocal } from '@/core/date'
import { Close, Download, Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { onUnmounted, ref, watch } from 'vue'

// Composables
import type { ExerciseItem } from '@/features/exercise-library' // 用於函式參數型別定義
import { useRestTimer } from '../composables/useRestTimer'
import { useWorkoutSession, type SessionSet } from '../composables/useWorkoutSession'
import type { CreateWorkoutLogData, WorkoutLogItem } from '../types'

const props = defineProps<{
  visible: boolean
  recordDate: string
  editData?: WorkoutLogItem | null
  defaultTitle?: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'submit', data: CreateWorkoutLogData): void
}>()

// --- 1. 使用新的 Session Composable ---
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
  startTimer,
  stopTimer,
  resetSession,
  preparePayload,
} = useWorkoutSession()

// --- 2. Rest Timer 邏輯 ---
const {
  isRunning: isResting,
  formattedTime: restTimeStr,
  startRest,
  stopRest,
  addTime,
  progress: restProgress,
  totalTime,
} = useRestTimer()

const defaultRestSeconds = ref(90)
const currentRestingSet = ref<SessionSet | null>(null)

const handleStartRest = (set: SessionSet) => {
  currentRestingSet.value = set
  const duration = defaultRestSeconds.value
  startRest(duration)
  set.rest_seconds = duration
}
const handleAdjustRestTime = (seconds: number) => {
  addTime(seconds)
  if (currentRestingSet.value) {
    currentRestingSet.value.rest_seconds = totalTime.value
  }
}

// --- 3. UI 狀態 ---
const showExerciseSelector = ref(false)
const showHistorySelector = ref(false)

// --- 4. 初始化邏輯 (Watch) ---
watch(
  () => props.visible,
  (isOpen) => {
    if (isOpen) {
      currentRestingSet.value = null

      if (props.editData) {
        mode.value = 'edit'
        stopTimer()
        loadFromLog(props.editData)

        const start = new Date(props.editData.start_time)
        const end = props.editData.end_time ? new Date(props.editData.end_time) : new Date()

        manualDate.value = formatDateLocal(start)
        manualStartTime.value = start.toTimeString().slice(0, 5)
        manualEndTime.value = end.toTimeString().slice(0, 5)
      } else {
        resetSession()
        title.value = props.defaultTitle || '日常訓練'

        const todayStr = formatDateLocal(new Date())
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

// 切換 Live / Manual 模式
const toggleMode = () => {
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

// --- 5. 事件處理函式 (修正 TypeScript 報錯之處) ---

/**
 * 處理動作選擇 (修正 handleAddExercise)
 */
const handleAddExercise = (ex: ExerciseItem) => {
  addExercise(ex)
  showExerciseSelector.value = false
}

/**
 * 處理歷史紀錄匯入 (修正 handleImportHistory)
 */
const handleImportHistory = (log: WorkoutLogItem) => {
  loadFromLog(log, true) // true 代表是匯入
  ElMessage.success('歷史課表匯入成功')
  showHistorySelector.value = false
}

/**
 * 送出表單
 */
const handleSubmit = () => {
  stopTimer()
  stopRest()

  const payload = preparePayload()

  if (!payload) {
    ElMessage.warning('請至少加入一組動作')
    return
  }

  if (mode.value !== 'live' && !payload.start_time) {
    manualDate.value = formatDateLocal(new Date())
    manualStartTime.value = '00:00'
    return handleSubmit()
  }

  emit('submit', payload)
  emit('update:visible', false)
}

const handleClose = () => emit('update:visible', false)

onUnmounted(() => {
  stopTimer()
  stopRest()
})
</script>

<template>
  <el-drawer
    :model-value="visible"
    direction="rtl"
    size="100%"
    :with-header="false"
    :show-close="false"
    destroy-on-close
    class="!w-full md:!w-[500px] !rounded-l-2xl no-header-drawer !bg-gray-50 dark:!bg-zinc-950"
    @close="handleClose"
  >
    <div class="h-full flex flex-col bg-gray-50 dark:bg-zinc-950 relative">
      <SessionHeader
        :mode="mode"
        :live-duration="liveDuration"
        :manual-date="manualDate"
        @close="handleClose"
        @submit="handleSubmit"
      />

      <div class="flex-1 overflow-y-auto p-4 space-y-6 pb-32 custom-scrollbar">
        <SessionBasicInfo
          v-model:title="title"
          v-model:note="note"
          v-model:default-rest="defaultRestSeconds"
          v-model:date="manualDate"
          v-model:start-time="manualStartTime"
          v-model:end-time="manualEndTime"
          :mode="mode"
          @toggle-mode="toggleMode"
        />

        <WorkoutSessionExercise
          v-for="(exercise, index) in activeExercises"
          :key="index"
          :exercise="exercise"
          :index="index"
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

        <div class="grid grid-cols-2 gap-3">
          <button
            @click="showHistorySelector = true"
            class="py-4 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-100 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <el-icon><Download /></el-icon>
            <span>匯入紀錄</span>
          </button>

          <button
            @click="showExerciseSelector = true"
            class="py-4 rounded-2xl bg-gray-100 dark:bg-zinc-800 border-2 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-gray-300 font-bold hover:bg-gray-200 dark:hover:bg-zinc-700/80 transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <el-icon><Plus /></el-icon>
            <span>新增動作</span>
          </button>
        </div>
      </div>

      <transition name="slide-up">
        <div
          v-if="isResting"
          class="absolute bottom-0 left-0 right-0 bg-gray-900 text-white p-4 rounded-t-3xl shadow-2xl z-30 flex items-center justify-between border-t border-gray-700"
        >
          <div
            class="absolute inset-0 bg-indigo-600/20 z-0 pointer-events-none origin-left transition-transform duration-1000 ease-linear"
            :style="{ transform: `scaleX(${restProgress / 100})` }"
          ></div>
          <div class="relative z-10 flex items-center gap-4">
            <div class="text-xs font-bold text-gray-400 uppercase tracking-widest">Resting</div>
            <div class="text-3xl font-black font-mono">{{ restTimeStr }}</div>
          </div>
          <div class="relative z-10 flex items-center gap-2">
            <button
              @click="handleAdjustRestTime(30)"
              class="px-3 py-1 bg-gray-700 rounded-lg text-xs font-bold"
            >
              +30s
            </button>
            <button
              @click="handleAdjustRestTime(-10)"
              class="px-3 py-1 bg-gray-700 rounded-lg text-xs font-bold"
            >
              -10s
            </button>
            <button
              @click="stopRest"
              class="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-600 transition shadow-lg ml-2"
            >
              <el-icon><Close /></el-icon>
            </button>
          </div>
        </div>
      </transition>

      <ExerciseSelectorDrawer v-model:visible="showExerciseSelector" @select="handleAddExercise" />
      <WorkoutHistorySelector v-model:visible="showHistorySelector" @select="handleImportHistory" />
    </div>
  </el-drawer>
</template>

<style scoped>
/* 保持原樣 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s ease;
}
.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}
</style>
