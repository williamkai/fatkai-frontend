<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Close, Plus, Timer, Calendar, EditPen, Setting } from '@element-plus/icons-vue'
import { useRestTimer } from '@/composables/useRestTimer'
import type { WorkoutLogItem, CreateWorkoutLogData } from '@/api/workout-log'
import type { ExerciseItem } from '@/api/exercise'

// 引入元件
import WorkoutSessionExercise, {
  type SessionExerciseItem,
  type SessionSet,
} from './WorkoutSessionExercise.vue'
import ExerciseSelectorDrawer from './ExerciseSelectorDrawer.vue'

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

// --- 工具函式：取得本地日期的 YYYY-MM-DD 字串 (解決時區問題) ---
// 這樣不管你在世界哪裡，都會拿到你手錶上的日期，而不是 UTC 時間
const getLocalDateStr = (date: Date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
// ★★★ 新增這個：把 Date 轉成 "YYYY-MM-DDTHH:mm:ss" (不含 Z，也不轉 UTC) ★★★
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

// 全域預設休息時間 (秒)
const defaultRestSeconds = ref(90)
// 追蹤當前正在休息的那一組 (SessionSet 型別已在 import 處定義)
const currentRestingSet = ref<SessionSet | null>(null)

// --- 1. Session Timer (Live Mode) ---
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

// --- 2. Rest Timer ---
const {
  isRunning: isResting,
  formattedTime: restTimeStr,
  startRest,
  stopRest,
  addTime,
  progress: restProgress,
  totalTime, // ★ 現在這裡不會報錯了，因為 useRestTimer 已經匯出了
} = useRestTimer()

// 子元件觸發開始休息
const handleStartRest = (set: SessionSet) => {
  // 1. 綁定當前組
  currentRestingSet.value = set
  // 2. 讀取全域設定
  const duration = defaultRestSeconds.value
  // 3. 啟動計時
  startRest(duration)
  // 4. 同步寫入
  set.rest_seconds = duration
}

// 調整休息時間 (+30s / -10s)
const handleAdjustRestTime = (seconds: number) => {
  addTime(seconds)
  // 雙向綁定：如果現在有正在休息的組，它的數字也要跟著變
  if (currentRestingSet.value) {
    currentRestingSet.value.rest_seconds = totalTime.value
  }
}

// --- 3. 資料與邏輯 ---
const sessionTitle = ref('日常訓練')
const sessionNote = ref('')
const activeExercises = ref<SessionExerciseItem[]>([])
const showExerciseSelector = ref(false)

const transformLogToSession = (log: WorkoutLogItem): SessionExerciseItem[] => {
  const groups = new Map<number, SessionExerciseItem>()
  log.sets.forEach((set) => {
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
      _tempId: set.id,
      exercise_id: exId,
      rest_seconds: set.rest_seconds || 0,
    })
  })
  return Array.from(groups.values())
}

// --- 4. 初始化 ---
watch(
  () => props.visible,
  (isOpen) => {
    if (isOpen) {
      currentRestingSet.value = null

      if (props.editData) {
        // === 編輯模式 ===
        mode.value = 'edit'
        stopTimer()

        sessionTitle.value = props.editData.title || '日常訓練'
        sessionNote.value = props.editData.note || ''
        activeExercises.value = transformLogToSession(props.editData)

        const start = new Date(props.editData.start_time)
        const end = props.editData.end_time ? new Date(props.editData.end_time) : new Date()

        // ★ 使用 getLocalDateStr 修正時區
        manualDate.value = getLocalDateStr(start)
        manualStartTime.value = start.toTimeString().slice(0, 5)
        manualEndTime.value = end.toTimeString().slice(0, 5)
      } else {
        // === 新增模式 ===
        sessionTitle.value = props.defaultTitle || '日常訓練'
        sessionNote.value = ''
        activeExercises.value = []

        mode.value = 'live'
        liveDuration.value = 0
        liveStartTime.value = null
        startTimer()

        // ★ 使用 getLocalDateStr，若 props.recordDate 為空則取當下本地日期
        manualDate.value = props.recordDate || getLocalDateStr(new Date())
        manualStartTime.value = new Date().toTimeString().slice(0, 5)
        manualEndTime.value = new Date().toTimeString().slice(0, 5)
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

    // ★ 使用 getLocalDateStr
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

// --- 5. 動作操作 ---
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

// --- 6. 送出邏輯 ---
const handleSubmit = () => {
  stopTimer()
  stopRest()

  let finalStartStr = ''
  let finalEndStr = ''

  if (mode.value === 'live') {
    // Live 模式：使用工具函式，保留「你現在看到的本地時間」
    const start = liveStartTime.value || new Date()
    const end = new Date()

    finalStartStr = toLocalISOString(start)
    finalEndStr = toLocalISOString(end)
  } else {
    // Manual/Edit 模式：直接拼接字串，完全不經過 Date 物件的時區轉換
    if (!manualDate.value || !manualStartTime.value) {
      manualDate.value = getLocalDateStr(new Date())
      manualStartTime.value = '00:00'
    }

    // ★ 直接拼字串，這就是最單純的「所見即所得」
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

const handleClose = () => {
  emit('update:visible', false)
}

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
              <div class="relative">
                <input
                  type="date"
                  v-model="manualDate"
                  class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
                />
              </div>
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
      </div>

      <div
        class="absolute bottom-6 left-0 right-0 px-6 flex justify-center pointer-events-none z-10 transition-all duration-300"
        :class="{ 'translate-y-[-80px]': isResting }"
      >
        <button
          @click="showExerciseSelector = true"
          class="pointer-events-auto shadow-xl shadow-indigo-600/30 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-full font-bold flex items-center gap-2 transition-all active:scale-95 hover:-translate-y-1"
        >
          <el-icon><Plus /></el-icon> 新增動作
        </button>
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
