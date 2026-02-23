// src/composables/useWorkoutSession.ts
import { ref } from 'vue'
import type { WorkoutLogItem, CreateWorkoutLogData, CreateWorkoutSetData } from '@/api/workout-log'
import type { ExerciseItem } from '@/api/exercise'
import { formatDateTimeLocal, combineDateTime } from '@/utils/date' // 引入工具
// 定義前端編輯用的介面 (需包含暫時 ID)
export interface SessionSet extends CreateWorkoutSetData {
  _tempId: number
}

export interface SessionExerciseItem {
  exercise_id: number
  name: string
  part: string
  sets: SessionSet[]
}

export function useWorkoutSession() {
  // --- 狀態 ---
  const title = ref('日常訓練')
  const note = ref('')
  const activeExercises = ref<SessionExerciseItem[]>([])

  // 時間狀態
  const mode = ref<'live' | 'manual' | 'edit'>('live')
  const manualDate = ref('')
  const manualStartTime = ref('')
  const manualEndTime = ref('')

  // 計時器相關
  const liveDuration = ref(0)
  const liveStartTime = ref<Date | null>(null)
  let timerInterval: number | null = null

  // --- 核心邏輯: 動作操作 ---

  // 1. 加入動作 (從動作庫選)
  const addExercise = (ex: ExerciseItem) => {
    activeExercises.value.push({
      exercise_id: ex.id,
      name: ex.name,
      part: ex.part ?? '',
      sets: [
        { _tempId: Date.now(), exercise_id: ex.id, weight: 0, reps: 0, rpe: 8, rest_seconds: 0 },
      ],
    })
  }

  // 2. 加入組數
  const addSet = (exerciseIndex: number) => {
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

  // 3. 移除組數
  const removeSet = (exerciseIndex: number, setIndex: number) => {
    const ex = activeExercises.value[exerciseIndex]
    if (!ex) return
    ex.sets.splice(setIndex, 1)
  }

  // 4. 移除動作
  const removeExercise = (index: number) => {
    activeExercises.value.splice(index, 1)
  }

  // --- 核心邏輯: 資料轉換 ---

  // 將後端 Log 轉為前端 Session (用於編輯或匯入歷史)
  const loadFromLog = (log: WorkoutLogItem, isImport: boolean = false) => {
    // 如果是匯入，標題為空才覆寫；如果是編輯，直接覆寫
    if (!isImport || title.value === '日常訓練' || title.value === '') {
      title.value = log.title
    }
    if ((!isImport || !note.value) && log.note) {
      note.value = log.note
    }

    // 轉換 Sets 結構
    const groups = new Map<number, SessionExerciseItem>()
    log.sets.forEach((set, idx) => {
      const exId = set.exercise_id
      if (!groups.has(exId)) {
        groups.set(exId, {
          exercise_id: exId,
          // 💡 修正 2：直接讀取第一層的 name 與 part
          name: set.exercise_name,
          part: set.exercise_part ?? '',
          sets: [],
        })
      }
      groups.get(exId)?.sets.push({
        ...set,
        _tempId: Date.now() + idx, // 產生唯一 key
        exercise_id: exId,
        rest_seconds: isImport ? 0 : set.rest_seconds || 0, // 匯入時歸零休息時間
      })
    })

    const converted = Array.from(groups.values())

    if (isImport) {
      activeExercises.value.push(...converted)
    } else {
      activeExercises.value = converted
    }
  }

  // --- 核心邏輯: 計時器 ---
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

  const resetSession = () => {
    stopTimer()
    title.value = '日常訓練'
    note.value = ''
    activeExercises.value = []
    liveDuration.value = 0
    liveStartTime.value = null
    mode.value = 'live'
  }

  // --- 準備送出資料 (Payload) ---
  const preparePayload = (): CreateWorkoutLogData | null => {
    // 處理時間
    let finalStartStr = ''
    let finalEndStr = ''

    if (mode.value === 'live') {
      // Live 模式：直接用 Date 物件轉字串
      const start = liveStartTime.value || new Date()
      const end = new Date()

      finalStartStr = formatDateTimeLocal(start) // 使用工具
      finalEndStr = formatDateTimeLocal(end) // 使用工具
    } else {
      // Manual 模式：合併字串
      if (!manualDate.value || !manualStartTime.value) return null

      finalStartStr = combineDateTime(manualDate.value, manualStartTime.value) // 使用工具

      const endTimeStr = manualEndTime.value || manualStartTime.value
      finalEndStr = combineDateTime(manualDate.value, endTimeStr) // 使用工具
    }

    // 扁平化 Sets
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

    if (allSets.length === 0) return null

    return {
      title: title.value,
      note: note.value,
      start_time: finalStartStr,
      end_time: finalEndStr,
      sets: allSets,
    }
  }

  return {
    // State
    title,
    note,
    activeExercises,
    mode,
    manualDate,
    manualStartTime,
    manualEndTime,
    liveDuration,
    liveStartTime,
    // Actions
    addExercise,
    addSet,
    removeSet,
    removeExercise,
    loadFromLog,
    startTimer,
    stopTimer,
    resetSession,
    preparePayload,
  }
}
