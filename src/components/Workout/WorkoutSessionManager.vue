<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
// ★★★ 修正點 1：把 Time 改成 Timer ★★★
import { Close, Plus, Timer, Search, Delete } from '@element-plus/icons-vue'
import type { CreateWorkoutLogData, CreateWorkoutSetData } from '@/api/workout-log'
import { useExerciseList } from '@/composables/useExerciseList'
import type { ExerciseItem } from '@/api/exercise'
import ExerciseFormDialog from '@/components/Exercise/ExerciseFormDialog.vue'

// 定義 Props 與 Emits
defineProps<{
  visible: boolean
  recordDate: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'submit', data: CreateWorkoutLogData): void
}>()

// --- 1. 計時器邏輯 ---
const startTime = ref<Date | null>(null)
const duration = ref(0)
let timerInterval: number | null = null

const formattedDuration = computed(() => {
  const h = Math.floor(duration.value / 3600)
    .toString()
    .padStart(2, '0')
  const m = Math.floor((duration.value % 3600) / 60)
    .toString()
    .padStart(2, '0')
  const s = (duration.value % 60).toString().padStart(2, '0')
  return `${h}:${m}:${s}`
})

const startTimer = () => {
  if (timerInterval) return
  startTime.value = new Date()
  timerInterval = window.setInterval(() => {
    duration.value++
  }, 1000)
}

const stopTimer = () => {
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
}

const initSession = () => {
  if (!startTime.value) {
    startTimer()
  }
}

// --- 2. 訓練內容數據結構 ---
interface SessionSet {
  weight: number
  reps: number
  rpe: number | null
}

interface SessionExercise {
  exercise_id: number
  name: string
  part: string
  sets: SessionSet[]
}

const sessionTitle = ref('日常訓練')
const sessionNote = ref('')
const activeExercises = ref<SessionExercise[]>([])

// --- 3. 新增動作邏輯 ---
const showExerciseSelector = ref(false)
const { exerciseList, queryParams, fetchExercises } = useExerciseList()

const openSelector = () => {
  showExerciseSelector.value = true
  fetchExercises()
}

const addExerciseToSession = (ex: ExerciseItem) => {
  activeExercises.value.push({
    exercise_id: ex.id,
    name: ex.name,
    part: ex.part || '',
    sets: [{ weight: 0, reps: 0, rpe: null }],
  })
  showExerciseSelector.value = false
}

// --- 4. 組數操作 ---
const addSet = (exerciseIndex: number) => {
  const ex = activeExercises.value[exerciseIndex]
  if (!ex) return

  const lastSet = ex.sets[ex.sets.length - 1]
  ex.sets.push({
    weight: lastSet ? lastSet.weight : 0,
    reps: lastSet ? lastSet.reps : 0,
    rpe: lastSet ? lastSet.rpe : null,
  })
}

const removeSet = (exerciseIndex: number, setIndex: number) => {
  const ex = activeExercises.value[exerciseIndex]
  if (!ex) return

  ex.sets.splice(setIndex, 1)
}

const removeExercise = (index: number) => {
  activeExercises.value.splice(index, 1)
}

// --- 5. 送出訓練 ---
const handleSubmit = () => {
  stopTimer()

  const allSets: CreateWorkoutSetData[] = []

  activeExercises.value.forEach((ex) => {
    ex.sets.forEach((s) => {
      allSets.push({
        exercise_id: ex.exercise_id,
        weight: s.weight,
        reps: s.reps,
        rpe: s.rpe,
        rest_seconds: 0,
      })
    })
  })

  if (allSets.length === 0) return

  const payload: CreateWorkoutLogData = {
    title: sessionTitle.value,
    note: sessionNote.value,
    start_time: startTime.value?.toISOString(),
    end_time: new Date().toISOString(),
    sets: allSets,
  }

  emit('submit', payload)
  emit('update:visible', false)

  startTime.value = null
  duration.value = 0
  activeExercises.value = []
}

const handleClose = () => {
  emit('update:visible', false)
}

const showCreateExerciseDialog = ref(false)
const handleCreateSuccess = () => {
  fetchExercises()
}

onUnmounted(() => {
  stopTimer()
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
    @open="initSession"
    @close="handleClose"
  >
    <div class="h-full flex flex-col bg-gray-50 dark:bg-zinc-950">
      <div
        class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 p-4 flex justify-between items-center z-20 shadow-sm"
      >
        <button @click="handleClose" class="p-2 -ml-2 text-gray-400 hover:text-gray-600">
          <el-icon class="text-2xl"><Close /></el-icon>
        </button>

        <div class="flex flex-col items-center">
          <div class="text-xs text-gray-400 font-bold tracking-widest uppercase">Workout Time</div>
          <div
            class="text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 flex items-center gap-1"
          >
            <el-icon><Timer /></el-icon>
            {{ formattedDuration }}
          </div>
        </div>

        <button
          @click="handleSubmit"
          class="px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/30 transition-all active:scale-95"
        >
          完成
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-4 space-y-6 pb-24 custom-scrollbar">
        <div
          class="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800"
        >
          <input
            v-model="sessionTitle"
            type="text"
            class="w-full text-xl font-black bg-transparent border-none outline-none placeholder-gray-300 dark:text-white mb-2"
            placeholder="輸入訓練標題..."
          />
          <textarea
            v-model="sessionNote"
            rows="2"
            class="w-full text-sm bg-gray-50 dark:bg-zinc-800 rounded-xl p-3 border-none outline-none resize-none dark:text-gray-300"
            placeholder="寫點筆記... (狀態、心情)"
          ></textarea>
        </div>

        <div
          v-for="(exercise, exIdx) in activeExercises"
          :key="exIdx"
          class="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-sm"
        >
          <div
            class="p-3 bg-gray-50 dark:bg-zinc-800/50 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center"
          >
            <div class="flex items-center gap-2">
              <span class="text-lg font-bold text-gray-800 dark:text-white">{{
                exercise.name
              }}</span>
              <span
                class="text-[10px] px-1.5 py-0.5 bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded font-bold"
                >{{ exercise.part }}</span
              >
            </div>
            <button @click="removeExercise(exIdx)" class="text-gray-400 hover:text-red-500 p-1">
              <el-icon><Close /></el-icon>
            </button>
          </div>

          <div
            class="grid grid-cols-10 gap-2 px-3 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider text-center"
          >
            <div class="col-span-1">Set</div>
            <div class="col-span-3">kg</div>
            <div class="col-span-3">Reps</div>
            <div class="col-span-2">RPE</div>
            <div class="col-span-1"></div>
          </div>

          <div class="px-3 pb-3 space-y-2">
            <div
              v-for="(set, setIdx) in exercise.sets"
              :key="setIdx"
              class="grid grid-cols-10 gap-2 items-center"
            >
              <div class="col-span-1 flex justify-center">
                <div
                  class="w-6 h-6 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-gray-500"
                >
                  {{ setIdx + 1 }}
                </div>
              </div>
              <div class="col-span-3">
                <input
                  v-model.number="set.weight"
                  type="number"
                  class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white border-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 transition-all outline-none"
                  placeholder="0"
                />
              </div>
              <div class="col-span-3">
                <input
                  v-model.number="set.reps"
                  type="number"
                  class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-800 dark:text-white border-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 transition-all outline-none"
                  placeholder="0"
                />
              </div>
              <div class="col-span-2">
                <input
                  v-model.number="set.rpe"
                  type="number"
                  max="10"
                  class="w-full text-center bg-gray-50 dark:bg-zinc-800 rounded-lg py-1.5 font-bold text-gray-500 dark:text-gray-400 border-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 transition-all outline-none"
                  placeholder="-"
                />
              </div>
              <div class="col-span-1 flex justify-center">
                <button
                  @click="removeSet(exIdx, setIdx)"
                  class="text-gray-300 hover:text-red-400 transition-colors"
                >
                  <el-icon><Delete /></el-icon>
                </button>
              </div>
            </div>

            <button
              @click="addSet(exIdx)"
              class="w-full py-2 mt-2 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 text-xs font-bold text-gray-400 hover:text-indigo-500 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all flex items-center justify-center gap-1"
            >
              <el-icon><Plus /></el-icon> Add Set
            </button>
          </div>
        </div>

        <div v-if="activeExercises.length === 0" class="py-12 text-center text-gray-400">
          <div class="text-4xl mb-2 opacity-30">🏋️</div>
          <p>尚未加入任何動作</p>
          <p class="text-xs">點擊下方按鈕開始安排訓練</p>
        </div>
      </div>

      <div class="absolute bottom-6 left-0 right-0 px-6 flex justify-center pointer-events-none">
        <button
          @click="openSelector"
          class="pointer-events-auto shadow-xl shadow-indigo-600/30 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-full font-bold flex items-center gap-2 transition-all active:scale-95 hover:-translate-y-1"
        >
          <el-icon><Plus /></el-icon> 新增動作 (Add Exercise)
        </button>
      </div>

      <el-drawer
        v-model="showExerciseSelector"
        title="選擇動作"
        direction="btt"
        size="80%"
        append-to-body
        class="!rounded-t-3xl"
      >
        <div class="flex flex-col h-full">
          <div class="px-4 pb-2">
            <div class="relative">
              <el-icon class="absolute left-3 top-3 text-gray-400"><Search /></el-icon>
              <input
                v-model="queryParams.keyword"
                type="text"
                placeholder="搜尋動作..."
                class="w-full bg-gray-100 dark:bg-zinc-800 py-2.5 pl-10 pr-4 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
              />
            </div>
          </div>

          <div class="flex-1 overflow-y-auto p-4 space-y-2">
            <div
              v-for="ex in exerciseList"
              :key="ex.id"
              @click="addExerciseToSession(ex)"
              class="p-3 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl flex justify-between items-center cursor-pointer hover:border-indigo-500 transition-all"
            >
              <div>
                <div class="font-bold text-gray-800 dark:text-white">{{ ex.name }}</div>
                <div class="text-xs text-gray-400">{{ ex.part }} · {{ ex.type }}</div>
              </div>
              <el-icon class="text-indigo-500"><Plus /></el-icon>
            </div>

            <div v-if="exerciseList.length === 0" class="text-center py-8 text-gray-400">
              <p>找不到動作？</p>
              <button
                @click="showCreateExerciseDialog = true"
                class="text-indigo-500 font-bold mt-2"
              >
                建立新動作
              </button>
            </div>
          </div>
        </div>
      </el-drawer>

      <ExerciseFormDialog
        v-model="showCreateExerciseDialog"
        :edit-data="null"
        @success="handleCreateSuccess"
      />
    </div>
  </el-drawer>
</template>

<style scoped>
:deep(.el-drawer__header) {
  display: none;
}
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
</style>
