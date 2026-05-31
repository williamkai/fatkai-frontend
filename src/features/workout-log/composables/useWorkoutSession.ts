import {
  encodeDateToApiIsoUtc,
  encodeLocalYmdAndTimeToApiIsoUtc,
  resolveManualEndDateYmd,
} from '@/core/utils/date'
import type { ExerciseItem } from '@/features/exercise-library/types'
import type { CreateWorkoutLogData, SessionExerciseItem, WorkoutLogItem } from '../types'

export function useWorkoutSession() {
  let tempIdCounter = 0
  const nextTempId = () => ++tempIdCounter
  const title = ref('日常訓練')
  const note = ref('')
  const activeExercises = ref<SessionExerciseItem[]>([])

  const mode = ref<'live' | 'manual' | 'edit'>('live')
  const manualDate = ref('')
  const manualStartTime = ref('')
  const manualEndTime = ref('')

  const liveDuration = ref(0)
  const liveStartTime = ref<Date | null>(null)
  let timerInterval: number | null = null

  const addExercise = (ex: ExerciseItem) => {
    activeExercises.value.push({
      exercise_id: ex.id,
      name: ex.name,
      part: ex.part ?? '',
      sets: [
        { _tempId: nextTempId(), exercise_id: ex.id, weight: 0, reps: 0, rpe: 8, rest_seconds: 0 },
      ],
    })
    ElMessage.success({ message: `已加入：${ex.name}`, grouping: true })
  }

  const addSet = (exerciseIndex: number) => {
    const ex = activeExercises.value[exerciseIndex]
    if (!ex) return
    const lastSet = ex.sets[ex.sets.length - 1]

    ex.sets.push({
      _tempId: nextTempId(),
      exercise_id: ex.exercise_id,
      weight: lastSet ? lastSet.weight : 0,
      reps: lastSet ? lastSet.reps : 0,
      rpe: lastSet ? lastSet.rpe : 8,
      rest_seconds: 0,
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

  const loadFromLog = (log: WorkoutLogItem, isImport: boolean = false) => {
    if (!isImport || title.value === '日常訓練' || title.value === '') {
      title.value = log.title ?? ''
    }
    if ((!isImport || !note.value) && log.note != null) {
      note.value = log.note
    }
    const sortedSets = [...log.sets].sort((a, b) => {
      const orderA = a.set_order ?? a.id
      const orderB = b.set_order ?? b.id
      return orderA - orderB
    })

    const groups = new Map<number, SessionExerciseItem>()
    sortedSets.forEach((set) => {
      const exId = set.exercise_id
      if (!groups.has(exId)) {
        groups.set(exId, {
          exercise_id: exId,
          name: set.exercise_name,
          part: set.exercise_part ?? '',
          sets: [],
        })
      }
      groups.get(exId)?.sets.push({
        ...set,
        _tempId: nextTempId(),
        exercise_id: exId,
        rest_seconds: isImport ? 0 : set.rest_seconds || 0,
      })
    })

    const converted = Array.from(groups.values())

    if (isImport) {
      activeExercises.value.push(...converted)
    } else {
      activeExercises.value = converted
    }
  }

  const importFromHistory = (log: WorkoutLogItem) => {
    loadFromLog(log, true)
    ElMessage.success('歷史課表匯入成功')
  }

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

  const preparePayload = (): CreateWorkoutLogData | null => {
    let finalStartStr = ''
    let finalEndStr = ''

    if (mode.value === 'live') {
      const start = liveStartTime.value || new Date()
      const end = new Date()

      finalStartStr = encodeDateToApiIsoUtc(start)
      finalEndStr = encodeDateToApiIsoUtc(end)
    } else {
      if (!manualDate.value || !manualStartTime.value) return null

      finalStartStr = encodeLocalYmdAndTimeToApiIsoUtc(manualDate.value, manualStartTime.value)

      const endTimeStr = manualEndTime.value || manualStartTime.value
      const endDateYmd = resolveManualEndDateYmd(
        manualDate.value,
        manualStartTime.value,
        endTimeStr,
      )
      finalEndStr = encodeLocalYmdAndTimeToApiIsoUtc(endDateYmd, endTimeStr)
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

    if (allSets.length === 0) {
      ElMessage.warning('請至少加入一組動作')
      return null
    }

    return {
      title: title.value,
      note: note.value,
      start_time: finalStartStr,
      end_time: finalEndStr,
      sets: allSets,
    }
  }
  onBeforeUnmount(() => {
    stopTimer()
  })

  return {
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
    startTimer,
    stopTimer,
    resetSession,
    preparePayload,
  }
}
