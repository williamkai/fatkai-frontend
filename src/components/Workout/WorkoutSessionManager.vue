<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Close, Plus, Timer, Calendar, EditPen } from '@element-plus/icons-vue'
import { useRestTimer } from '@/composables/useRestTimer'
import type { WorkoutLogItem, CreateWorkoutLogData } from '@/api/workout-log'
import type { ExerciseItem } from '@/api/exercise'

// 引入元件
import WorkoutSessionExercise, { type SessionExerciseItem } from './WorkoutSessionExercise.vue'
import ExerciseSelectorDrawer from './ExerciseSelectorDrawer.vue'

const props = defineProps<{
  visible: boolean
  recordDate: string // 父層傳入的預設日期 (例如今天)
  editData?: WorkoutLogItem | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'submit', data: CreateWorkoutLogData): void
}>()

// --- 狀態定義 ---
// 模式：'live' (計時中), 'manual' (手動補登), 'edit' (編輯舊資料)
const mode = ref<'live' | 'manual' | 'edit'>('live')

// 手動模式/編輯模式用的時間欄位
const manualDate = ref('') // YYYY-MM-DD
const manualStartTime = ref('') // HH:mm
const manualEndTime = ref('') // HH:mm

// --- 1. Session Timer (Live Mode 專用) ---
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
  // 如果還沒開始過，記錄現在時間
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

// --- 2. Rest Timer (組間休息) ---
const {
  isRunning: isResting,
  formattedTime: restTimeStr,
  startRest,
  stopRest,
  addTime: addRestTime,
  progress: restProgress,
} = useRestTimer()

// --- 3. 資料與邏輯 ---
const sessionTitle = ref('日常訓練')
const sessionNote = ref('')
const activeExercises = ref<SessionExerciseItem[]>([])
const showExerciseSelector = ref(false)

// 輔助：把後端 Log 轉成前端編輯格式
const transformLogToSession = (log: WorkoutLogItem): SessionExerciseItem[] => {
  const groups = new Map<number, SessionExerciseItem>()
  log.sets.forEach((set) => {
    const exId = set.exercise_info.id
    if (!groups.has(exId)) {
      groups.set(exId, {
        exercise_id: exId,
        name: set.exercise_info.name,
        part: set.exercise_info.part || '',
        sets: [],
      })
    }
    groups.get(exId)?.sets.push({
      ...set,
      _tempId: set.id, // 用後端 ID 當 key，方便 Vue 追蹤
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
      if (props.editData) {
        // === 編輯模式 ===
        mode.value = 'edit'
        stopTimer()

        // 回填基本資料
        sessionTitle.value = props.editData.title || '日常訓練'
        sessionNote.value = props.editData.note || ''
        activeExercises.value = transformLogToSession(props.editData)

        // 回填時間
        const start = new Date(props.editData.start_time)
        const end = props.editData.end_time ? new Date(props.editData.end_time) : new Date()

        manualDate.value = props.recordDate ?? new Date().toISOString().split('T')[0]
        manualStartTime.value = start.toTimeString().slice(0, 5) // HH:mm
        manualEndTime.value = end.toTimeString().slice(0, 5) // HH:mm
      } else {
        // === 新增模式 ===
        sessionTitle.value = '日常訓練'
        sessionNote.value = ''
        activeExercises.value = []

        // 預設進入 Live 模式
        mode.value = 'live'
        liveDuration.value = 0
        liveStartTime.value = null // 重置
        startTimer()

        // 預填手動欄位（以防使用者想切換）
        manualDate.value = props.recordDate || (new Date().toISOString().split('T')[0] ?? '')
        manualStartTime.value = new Date().toTimeString().slice(0, 5)
        manualEndTime.value = new Date().toTimeString().slice(0, 5)
      }
    } else {
      // 關閉時清理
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

    // 切換時，把目前的計時器時間填入
    // 如果已經在計時，用實際開始時間；如果還沒，用現在
    const now = new Date()
    manualDate.value = now.toISOString().split('T')[0] ?? ''

    // 開始時間：如果有 liveStartTime 就用它，否則用現在
    const start = liveStartTime.value || now
    manualStartTime.value = start.toTimeString().slice(0, 5)

    // 結束時間：現在
    manualEndTime.value = now.toTimeString().slice(0, 5)
  } else if (mode.value === 'manual') {
    // 切回 Live (通常少用，但以防萬一)
    mode.value = 'live'
    liveStartTime.value = new Date() // 重新開始計時
    liveDuration.value = 0
    startTimer()
  }
}

// --- 5. 動作操作 ---
const addExerciseToSession = (ex: ExerciseItem) => {
  activeExercises.value.push({
    exercise_id: ex.id,
    name: ex.name,
    part: ex.part || '',
    sets: [
      { _tempId: Date.now(), exercise_id: ex.id, weight: 0, reps: 0, rpe: 8, rest_seconds: 0 },
    ],
  })
  showExerciseSelector.value = false // 關閉選擇器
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

  // 1. 計算時間
  let finalStartStr = ''
  let finalEndStr = ''

  if (mode.value === 'live') {
    // Live: 開始=計時開始時間, 結束=現在
    finalStartStr = liveStartTime.value?.toISOString() || new Date().toISOString()
    finalEndStr = new Date().toISOString()
  } else {
    // Manual/Edit: 拼湊 日期 + 時間
    if (!manualDate.value || !manualStartTime.value) {
      // 簡單防呆
      manualDate.value = new Date().toISOString().split('T')[0] ?? ''
      manualStartTime.value = '00:00'
    }
    // 這裡簡單拼湊字串，實際專案建議用 dayjs 處理時區
    finalStartStr = new Date(`${manualDate.value}T${manualStartTime.value}:00`).toISOString()

    // 如果沒填結束時間，預設跟開始時間一樣 (或加一小時，視需求)
    const endTimeStr = manualEndTime.value || manualStartTime.value
    finalEndStr = new Date(`${manualDate.value}T${endTimeStr}:00`).toISOString()
  }

  // 2. 攤平 Sets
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

  if (allSets.length === 0) {
    // 防呆：沒有動作不給送出，或者可以給個提示
    return
  }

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
    direction="btt"
    size="100%"
    :with-header="false"
    :show-close="false"
    destroy-on-close
    class="!rounded-t-3xl"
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
          @start-rest="startRest"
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
              @click="addRestTime(30)"
              class="px-3 py-1 bg-gray-700 rounded-lg text-xs font-bold hover:bg-gray-600 transition"
            >
              +30s
            </button>
            <button
              @click="addRestTime(-10)"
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
