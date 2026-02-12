<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Close, Plus, Timer, Calendar, EditPen, Setting, Download } from '@element-plus/icons-vue' // 新增 Download icon
import { useRestTimer } from '@/composables/useRestTimer'
import type { WorkoutLogItem, CreateWorkoutLogData } from '@/api/workout-log'
import type { ExerciseItem } from '@/api/exercise'

// 引入元件
import WorkoutSessionExercise, {
  type SessionExerciseItem,
  type SessionSet,
} from './WorkoutSessionExercise.vue'
import ExerciseSelectorDrawer from './ExerciseSelectorDrawer.vue'
import WorkoutHistorySelector from './WorkoutHistorySelector.vue' // ★★★ 1. 引入新組件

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

// --- 工具函式 ---
const getLocalDateStr = (date: Date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
const toLocalISOString = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}`
}

// --- 狀態定義 ---
const mode = ref<'live' | 'manual' | 'edit'>('live')
const manualDate = ref('')
const manualStartTime = ref('')
const manualEndTime = ref('')

const defaultRestSeconds = ref(90)
const currentRestingSet = ref<SessionSet | null>(null)

// --- Timer 邏輯 (略，保持不變) ---
const liveDuration = ref(0)
let timerInterval: number | null = null
const liveStartTime = ref<Date | null>(null)

const formattedLiveDuration = computed(() => {
  const h = Math.floor(liveDuration.value / 3600)
    .toString()
    .padStart(2, '0')
  const m = Math.floor((liveDuration.value % 3600) / 60)
    .toString()
    .padStart(2, '0')
  const s = (liveDuration.value % 60).toString().padStart(2, '0')
  return `${h}:${m}:${s}`
})

const startTimer = () => {
  if (timerInterval) return
  if (!liveStartTime.value) liveStartTime.value = new Date()
  timerInterval = window.setInterval(() => {
    liveDuration.value++
  }, 1000)
}
const stopTimer = () => {
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
}

// --- Rest Timer (略，保持不變) ---
const {
  isRunning: isResting,
  formattedTime: restTimeStr,
  startRest,
  stopRest,
  addTime,
  progress: restProgress,
  totalTime,
} = useRestTimer()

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

// --- 主要資料與邏輯 ---
const sessionTitle = ref('日常訓練')
const sessionNote = ref('')
const activeExercises = ref<SessionExerciseItem[]>([])
const showExerciseSelector = ref(false)
const showHistorySelector = ref(false) // ★★★ 2. 新增控制歷史視窗的變數

// 將後端回傳的 Log 轉為前端 Session 格式
const transformLogToSession = (log: WorkoutLogItem): SessionExerciseItem[] => {
  const groups = new Map<number, SessionExerciseItem>()
  log.sets.forEach((set, idx) => {
    const exId = set.exercise_info.id
    if (!groups.has(exId)) {
      groups.set(exId, {
        exercise_id: exId,
        name: set.exercise_info.name,
        part: set.exercise_info?.part ?? '',
        sets: [],
      })
    }
    groups.get(exId)?.sets.push({
      ...set,
      // ★★★ 關鍵：如果是匯入歷史紀錄，這裡的 _tempId 必須重新產生，避免 Vue 渲染錯誤
      _tempId: Date.now() + idx,
      exercise_id: exId,
      rest_seconds: set.rest_seconds || 0,
    })
  })
  return Array.from(groups.values())
}

// ★★★ 3. 匯入歷史紀錄的處理函式
const importFromHistory = (log: WorkoutLogItem) => {
  // 詢問使用者是否要覆蓋標題 (選擇性，這裡先簡單做：若標題是預設的才覆蓋)
  if (sessionTitle.value === '日常訓練' || sessionTitle.value === '') {
    sessionTitle.value = log.title
  }

  if (log.note) {
    if (!sessionNote.value) {
      sessionNote.value = log.note
    } else {
      // 選項：如果你希望是「附加」在後面，可以用這行：
      // sessionNote.value += `\n${log.note}`
    }
  }

  // 3. 轉換資料
  // 先用原本的邏輯轉出結構 (包含動作、組數、重量、次數)
  const importedExercises = transformLogToSession(log)

  // 4. ★ 新增：將組間休息時間歸零
  // 我們跑迴圈把每一組的 rest_seconds 強制設為 0
  importedExercises.forEach((ex) => {
    ex.sets.forEach((set) => {
      set.rest_seconds = 0
    })
  })

  // 5. 附加到目前列表後面
  activeExercises.value.push(...importedExercises)
}

// --- 初始化 (Watch) ---
watch(
  () => props.visible,
  (isOpen) => {
    if (isOpen) {
      currentRestingSet.value = null
      const todayStr = getLocalDateStr(new Date())
      const targetDate = props.recordDate || todayStr
      const isPastOrFuture = targetDate !== todayStr

      if (props.editData) {
        mode.value = 'edit'
        stopTimer()
        sessionTitle.value = props.editData.title || '日常訓練'
        sessionNote.value = props.editData.note || ''
        activeExercises.value = transformLogToSession(props.editData)

        const start = new Date(props.editData.start_time)
        const end = props.editData.end_time ? new Date(props.editData.end_time) : new Date()
        manualDate.value = getLocalDateStr(start)
        manualStartTime.value = start.toTimeString().slice(0, 5)
        manualEndTime.value = end.toTimeString().slice(0, 5)
      } else {
        sessionTitle.value = props.defaultTitle || '日常訓練'
        sessionNote.value = ''
        activeExercises.value = []

        if (isPastOrFuture) {
          mode.value = 'manual'
          stopTimer()
          manualDate.value = targetDate
          manualStartTime.value = '12:00'
          manualEndTime.value = '13:00'
        } else {
          mode.value = 'live'
          liveDuration.value = 0
          liveStartTime.value = null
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

const toggleMode = () => {
  if (mode.value === 'live') {
    stopTimer()
    mode.value = 'manual'
    const now = new Date()
    manualDate.value = getLocalDateStr(now)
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

// --- 動作操作 ---
const addExerciseToSession = (ex: ExerciseItem) => {
  activeExercises.value.push({
    exercise_id: ex.id,
    name: ex.name,
    part: ex.part ?? '',
    sets: [
      { _tempId: Date.now(), exercise_id: ex.id, weight: 0, reps: 0, rpe: 8, rest_seconds: 0 },
    ],
  })
  showExerciseSelector.value = false
}
const handleAddSet = (exerciseIndex: number) => {
  const ex = activeExercises.value[exerciseIndex]
  if (!ex) return
  const lastSet = ex.sets[ex.sets.length - 1]
  ex.sets.push({
    _tempId: Date.now(),
    exercise_id: ex.exercise_id,
    weight: lastSet ? lastSet.weight : 0,
    reps: lastSet ? lastSet.reps : 0,
    rpe: lastSet ? lastSet.rpe : 8,
    rest_seconds: 0,
  })
}
const handleRemoveSet = (exerciseIndex: number, setIndex: number) => {
  const ex = activeExercises.value[exerciseIndex]
  if (!ex) return
  ex.sets.splice(setIndex, 1)
}
const removeExercise = (index: number) => {
  activeExercises.value.splice(index, 1)
}

// --- 送出邏輯 ---
const handleSubmit = () => {
  stopTimer()
  stopRest()

  let finalStartStr = ''
  let finalEndStr = ''

  if (mode.value === 'live') {
    const start = liveStartTime.value || new Date()
    const end = new Date()
    finalStartStr = toLocalISOString(start)
    finalEndStr = toLocalISOString(end)
  } else {
    if (!manualDate.value || !manualStartTime.value) {
      manualDate.value = getLocalDateStr(new Date())
      manualStartTime.value = '00:00'
    }
    finalStartStr = `${manualDate.value}T${manualStartTime.value}:00`
    const endTimeStr = manualEndTime.value || manualStartTime.value
    finalEndStr = `${manualDate.value}T${endTimeStr}:00`
  }

  const allSets: CreateWorkoutLogData['sets'] = []
  activeExercises.value.forEach((ex) => {
    ex.sets.forEach((s) => {
      allSets.push({
        exercise_id: ex.exercise_id,
        weight: s.weight,
        reps: s.reps,
        rpe: s.rpe,
        rest_seconds: s.rest_seconds,
      })
    })
  })

  if (allSets.length === 0) return

  const payload: CreateWorkoutLogData = {
    title: sessionTitle.value,
    note: sessionNote.value,
    start_time: finalStartStr,
    end_time: finalEndStr,
    sets: allSets,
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
      <div
        class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 p-4 flex justify-between items-center z-20 shadow-sm"
      >
        <button @click="handleClose" class="p-2 -ml-2 text-gray-400 hover:text-gray-600">
          <el-icon class="text-2xl"><Close /></el-icon>
        </button>

        <div class="flex flex-col items-center">
          <div class="text-[10px] text-gray-400 font-bold tracking-widest uppercase mb-0.5">
            {{ mode === 'edit' ? 'Editing' : mode === 'manual' ? 'Manual Log' : 'Live Workout' }}
          </div>
          <div
            v-if="mode === 'live'"
            class="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
          >
            <el-icon><Timer /></el-icon>
            {{ formattedLiveDuration }}
          </div>
          <div
            v-else
            class="text-lg font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1"
          >
            <el-icon><Calendar /></el-icon>
            {{ manualDate }}
          </div>
        </div>

        <button
          @click="handleSubmit"
          class="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/30 transition-all active:scale-95"
        >
          {{ mode === 'edit' ? '更新' : '完成' }}
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-4 space-y-6 pb-32 custom-scrollbar">
        <div
          class="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 space-y-3 relative"
        >
          <div v-if="mode === 'live'" class="absolute right-4 top-4">
            <button
              @click="toggleMode"
              class="text-xs text-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-1 rounded-lg font-bold flex items-center gap-1 hover:bg-indigo-100 transition-colors"
            >
              <el-icon><EditPen /></el-icon> 補登/調整
            </button>
          </div>
          <div>
            <label class="text-xs text-gray-400 font-bold ml-1">標題</label>
            <input
              v-model="sessionTitle"
              type="text"
              class="w-full text-xl font-black bg-transparent border-none outline-none placeholder-gray-300 dark:text-white"
              placeholder="輸入訓練標題..."
            />
          </div>
          <div class="flex items-center justify-between bg-gray-50 dark:bg-zinc-800 p-3 rounded-xl">
            <div class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
              <el-icon><Setting /></el-icon>
              <span class="text-xs font-bold">預設組休時間</span>
            </div>
            <div class="flex items-center gap-2">
              <button
                @click="defaultRestSeconds = Math.max(30, defaultRestSeconds - 10)"
                class="w-6 h-6 bg-white dark:bg-zinc-700 rounded-full shadow flex items-center justify-center text-xs hover:text-indigo-500"
              >
                -
              </button>
              <span class="text-sm font-black font-mono w-8 text-center dark:text-white"
                >{{ defaultRestSeconds }}s</span
              >
              <button
                @click="defaultRestSeconds += 10"
                class="w-6 h-6 bg-white dark:bg-zinc-700 rounded-full shadow flex items-center justify-center text-xs hover:text-indigo-500"
              >
                +
              </button>
            </div>
          </div>
          <div
            v-if="mode !== 'live'"
            class="grid grid-cols-2 gap-3 pt-2 border-t border-gray-50 dark:border-zinc-800 animate-fade-in"
          >
            <div class="col-span-2">
              <label class="text-xs text-gray-400 font-bold ml-1">日期</label>
              <input
                type="date"
                v-model="manualDate"
                class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
              />
            </div>
            <div>
              <label class="text-xs text-gray-400 font-bold ml-1">開始時間</label>
              <input
                type="time"
                v-model="manualStartTime"
                class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
              />
            </div>
            <div>
              <label class="text-xs text-gray-400 font-bold ml-1">結束時間</label>
              <input
                type="time"
                v-model="manualEndTime"
                class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label class="text-xs text-gray-400 font-bold ml-1">筆記</label>
            <textarea
              v-model="sessionNote"
              rows="2"
              class="w-full text-sm bg-gray-50 dark:bg-zinc-800 rounded-xl p-3 border-none outline-none resize-none dark:text-gray-300 mt-1"
              placeholder="寫點筆記... (狀態、心情)"
            ></textarea>
          </div>
        </div>

        <WorkoutSessionExercise
          v-for="(exercise, index) in activeExercises"
          :key="index"
          :exercise="exercise"
          :index="index"
          @remove-exercise="removeExercise(index)"
          @start-rest="handleStartRest"
          @add-set="handleAddSet(index)"
          @remove-set="(setIdx) => handleRemoveSet(index, setIdx)"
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
              class="px-3 py-1 bg-gray-700 rounded-lg text-xs font-bold hover:bg-gray-600 transition"
            >
              +30s
            </button>
            <button
              @click="handleAdjustRestTime(-10)"
              class="px-3 py-1 bg-gray-700 rounded-lg text-xs font-bold hover:bg-gray-600 transition"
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

      <ExerciseSelectorDrawer
        v-model:visible="showExerciseSelector"
        @select="addExerciseToSession"
      />

      <WorkoutHistorySelector v-model:visible="showHistorySelector" @select="importFromHistory" />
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
.animate-fade-in {
  animation: fadeIn 0.3s ease-out;
}
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
