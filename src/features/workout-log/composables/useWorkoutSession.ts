import type { ComputedRef, Ref } from 'vue'

import {
  WORKOUT_NOTE_MAX_LENGTH,
  WORKOUT_TITLE_MAX_LENGTH,
  WORKOUT_REPS_MAX,
  WORKOUT_SETS_MAX_PER_SESSION,
} from '@/features/workout-log/constants'
import {
  encodeDateToApiIsoUtc,
  encodeTpeYmdAndTimeToApiIsoUtc,
  toTpeCalendarDateYmd,
  formatUtcIsoToTpeHms,
  resolveManualEndDateYmd,
} from '@/core/utils/date'
import { useExerciseCatalogSync } from '@/features/exercise-library/composables/useExerciseCatalogSync'
import type { WorkoutDraft } from '@/features/workout-log/types'
import type { ExerciseItem } from '@/features/exercise-library/types'
import type {
  CreateWorkoutLogData,
  CreateWorkoutSetData,
  SessionExerciseItem,
  WorkoutLogItem,
} from '../types'
import { normalizeRpe } from '../utils/normalizeRpe'
import { buildCoachRestNoteLines } from '../utils/coachRestNote'

function countSessionSets(exercises: SessionExerciseItem[]): number {
  return exercises.reduce((sum, ex) => sum + ex.sets.length, 0)
}

export interface UseWorkoutSessionReturn {
  title: Ref<string>
  note: Ref<string>
  activeExercises: Ref<SessionExerciseItem[]>
  mode: Ref<'live' | 'manual' | 'edit'>
  manualDate: Ref<string>
  manualStartTime: Ref<string>
  manualEndTime: Ref<string>
  liveDuration: Ref<number>
  liveStartTime: Ref<Date | null>
  totalSetCount: ComputedRef<number>
  isSetsFull: ComputedRef<boolean>
  addExercise: (ex: ExerciseItem) => void
  addSet: (exerciseIndex: number) => void
  removeSet: (exerciseIndex: number, setIndex: number) => void
  removeExercise: (index: number) => void
  loadFromLog: (log: WorkoutLogItem, isImport?: boolean) => Promise<void>
  importFromHistory: (log: WorkoutLogItem) => Promise<void>
  importFromCoachDraft: (draft: WorkoutDraft) => void
  startTimer: () => void
  stopTimer: () => void
  resetSession: () => void
  preparePayload: () => CreateWorkoutLogData | null
}

export function useWorkoutSession(): UseWorkoutSessionReturn {
  const exerciseCatalogSync = useExerciseCatalogSync()

  /**
   * 動作圖片來源優先順序：
   * 1) WorkoutSetItem.exercise_image_url——後端已升級（joinedload Exercise.image_file）時的權威
   *    來源，這批資料只要是線上 API 抓的就一律會有這個 key（值可能是 null，代表動作本身沒有圖片）。
   * 2) 本地動作目錄快取（exercise_catalog_mirror）join——PWA 離線 failover 時資料改讀本地
   *    workout session 鏡像，那份快照從未存過圖片欄位，API 也不會被呼叫，只能靠這條路徑補；
   *    後端尚未升級的過渡期也靠這條路徑。不打 /v1/exercises/{id}，避免匯入一次歷史訓練（可能好幾
   *    種不同動作）就要發好幾次請求。
   * 只在第 1 項缺欄位（undefined，代表後端沒給這個 key）的動作才查本地，全部動作都已有 API 欄位時
   * 完全不觸發這次 IndexedDB 查詢。兩者都查無資料時 image_url 為 null，畫面退回部位圖示。
   */
  const fetchLocalImageUrlMap = async (
    exerciseIds: number[],
  ): Promise<Map<number, string | null>> => {
    const uniqueIds = new Set(exerciseIds)
    if (uniqueIds.size === 0) return new Map()
    // 這是錦上添花的圖片補齊，不是使用者主動觸發的操作：本地 IndexedDB 查詢失敗（例如私密
    // 瀏覽模式、儲存空間配額問題）時不該讓整個 loadFromLog 連帶失敗、動作列表也顯示不出來，
    // 靜默退回查無資料（部位圖示）即可，只留 console 記錄方便事後追查。
    try {
      const records = await exerciseCatalogSync.listOfflineByServerIds(Array.from(uniqueIds))
      const map = new Map<number, string | null>()
      records.forEach((record) => {
        if (record.serverId !== null) {
          map.set(record.serverId, record.imageUrl)
        }
      })
      return map
    } catch (error: unknown) {
      console.error('讀取本地動作目錄快取失敗，動作圖片將退回部位圖示', error)
      return new Map()
    }
  }

  let tempIdCounter = 0
  const nextTempId = () => ++tempIdCounter
  let loadFromLogRequestId = 0
  const title = ref('日常訓練')
  const note = ref('')
  const activeExercises = ref<SessionExerciseItem[]>([])

  const mode = ref<'live' | 'manual' | 'edit'>('live')
  const manualDate = ref('')
  const manualStartTime = ref('')
  const manualEndTime = ref('')
  let originalTimes: Pick<WorkoutLogItem, 'start_time' | 'end_time'> | null = null

  const liveDuration = ref(0)
  const liveStartTime = ref<Date | null>(null)
  let timerInterval: number | null = null

  const totalSetCount = computed(() => countSessionSets(activeExercises.value))
  const isSetsFull = computed(() => totalSetCount.value >= WORKOUT_SETS_MAX_PER_SESSION)

  const addExercise = (ex: ExerciseItem) => {
    if (totalSetCount.value + 1 > WORKOUT_SETS_MAX_PER_SESSION) {
      ElMessage.warning(`單次訓練最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組`)
      return
    }
    activeExercises.value.push({
      _tempId: nextTempId(),
      exercise_id: ex.id,
      name: ex.name,
      part: ex.part ?? '',
      image_url: ex.image_url ?? null,
      sets: [
        { _tempId: nextTempId(), exercise_id: ex.id, weight: 0, reps: 1, rpe: 8, rest_seconds: 0 },
      ],
    })
    ElMessage.success({ message: `已加入：${ex.name}`, grouping: true })
  }

  const addSet = (exerciseIndex: number) => {
    if (isSetsFull.value) {
      ElMessage.warning(`單次訓練最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組`)
      return
    }
    const ex = activeExercises.value[exerciseIndex]
    if (!ex) return
    const lastSet = ex.sets[ex.sets.length - 1]

    ex.sets.push({
      _tempId: nextTempId(),
      exercise_id: ex.exercise_id,
      weight: lastSet ? lastSet.weight : 0,
      reps: lastSet ? lastSet.reps : 1,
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

  const loadFromLog = async (log: WorkoutLogItem, isImport: boolean = false): Promise<void> => {
    // 快速連續切換編輯不同訓練紀錄時，較舊呼叫的 fetchLocalImageUrlMap 可能晚於新呼叫完成；
    // 用遞增 request id 判斷「我是不是最新那次呼叫」，不是就放棄寫入，避免舊資料覆蓋新資料。
    const requestId = ++loadFromLogRequestId
    const sortedSets = [...log.sets].sort((a, b) => {
      const orderA = a.set_order ?? a.id
      const orderB = b.set_order ?? b.id
      return orderA - orderB
    })

    const exerciseIdsMissingApiImage = Array.from(
      new Set(
        sortedSets
          .filter((set) => set.exercise_image_url === undefined)
          .map((set) => set.exercise_id),
      ),
    )
    const localImageUrlByExerciseId = await fetchLocalImageUrlMap(exerciseIdsMissingApiImage)

    if (requestId !== loadFromLogRequestId) return
    if (!isImport) originalTimes = { start_time: log.start_time, end_time: log.end_time }

    if (!isImport || title.value === '日常訓練' || title.value === '') {
      title.value = log.title ?? ''
    }
    if (!isImport || !note.value) {
      note.value = log.note ?? ''
    }

    const groups: SessionExerciseItem[] = []
    sortedSets.forEach((set) => {
      const exId = set.exercise_id
      let group = groups[groups.length - 1]
      if (!group || group.exercise_id !== exId) {
        const imageUrl =
          set.exercise_image_url !== undefined
            ? set.exercise_image_url
            : (localImageUrlByExerciseId.get(exId) ?? null)
        group = {
          _tempId: nextTempId(),
          exercise_id: exId,
          name: set.exercise_name,
          part: set.exercise_part ?? '',
          image_url: imageUrl,
          sets: [],
        }
        groups.push(group)
      }
      group.sets.push({
        ...set,
        _tempId: nextTempId(),
        exercise_id: exId,
        rest_seconds: isImport ? 0 : set.rest_seconds || 0,
      })
    })

    const converted = groups

    if (isImport) {
      activeExercises.value.push(...converted)
    } else {
      activeExercises.value = converted
    }
  }

  const importFromHistory = async (log: WorkoutLogItem): Promise<void> => {
    if (totalSetCount.value + log.sets.length > WORKOUT_SETS_MAX_PER_SESSION) {
      ElMessage.warning(`單次訓練最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組，匯入後將超過上限`)
      return
    }
    await loadFromLog(log, true)
    ElMessage.success('歷史課表匯入成功')
  }

  /**
   * 教練課表是「目標」不是成果：只預填動作、組數與目標重量／次數／RPE，組間休息歸零（比照歷史匯入），
   * 建議組休寫入學員備註，其他教練備註不自動寫入。追加到現有動作後面，可混合多份；動作 id 為 Public Exercise，
   * 儲存時由後端既有 Fork 規則處理。
   */
  const importFromCoachDraft = (draft: WorkoutDraft): void => {
    if (totalSetCount.value + draft.sets.length > WORKOUT_SETS_MAX_PER_SESSION) {
      ElMessage.warning(`單次訓練最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組，匯入後將超過上限`)
      return
    }
    const existingLines = new Set(note.value.split('\n'))
    const restLines = buildCoachRestNoteLines(draft.sets).filter((line) => !existingLines.has(line))
    const mergedNote = [note.value, ...restLines].filter((line) => line !== '').join('\n')
    if ([...mergedNote].length > WORKOUT_NOTE_MAX_LENGTH) {
      ElMessage.warning(`匯入後備註將超過 ${WORKOUT_NOTE_MAX_LENGTH} 字，請先縮短備註再匯入`)
      return
    }
    if (draft.title && (title.value === '日常訓練' || title.value === '')) {
      title.value = draft.title
    }

    const groups: SessionExerciseItem[] = []
    draft.sets.forEach((set) => {
      let group = groups[groups.length - 1]
      if (!group || group.exercise_id !== set.exercise_id) {
        group = {
          _tempId: nextTempId(),
          exercise_id: set.exercise_id,
          name: set.exercise_name,
          part: set.exercise_part ?? '',
          image_url: set.exercise_image_url,
          sets: [],
        }
        groups.push(group)
      }
      group.sets.push({
        _tempId: nextTempId(),
        exercise_id: set.exercise_id,
        weight: set.weight ?? 0,
        reps: set.reps,
        rpe: set.rpe ?? 8,
        rest_seconds: 0,
      })
    })
    activeExercises.value.push(...groups)
    note.value = mergedNote

    if (draft.unavailable_exercises.length > 0) {
      ElMessage.warning(
        `已略過不可用的動作：${draft.unavailable_exercises.join('、')}，請自行重新選擇`,
      )
    }
    ElMessage.success('教練課表匯入成功')
  }

  const syncLiveDurationFromWallClock = (): void => {
    if (!liveStartTime.value) {
      liveDuration.value = 0
      return
    }
    liveDuration.value = Math.max(
      0,
      Math.floor((Date.now() - liveStartTime.value.getTime()) / 1000),
    )
  }

  const startTimer = () => {
    if (timerInterval) return
    if (!liveStartTime.value) liveStartTime.value = new Date()
    syncLiveDurationFromWallClock()
    timerInterval = window.setInterval(syncLiveDurationFromWallClock, 1000)
  }

  const stopTimer = () => {
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
    }
  }

  const resetSession = () => {
    // 使進行中的 loadFromLog 失效：關閉／開新場次後，晚到的舊歷史資料不能填進新場次
    loadFromLogRequestId += 1
    stopTimer()
    title.value = '日常訓練'
    note.value = ''
    activeExercises.value = []
    liveDuration.value = 0
    liveStartTime.value = null
    mode.value = 'live'
    originalTimes = null
    liveEndMemo = null
  }

  const preparePayload = (): CreateWorkoutLogData | null => {
    if ([...title.value].length > WORKOUT_TITLE_MAX_LENGTH) {
      ElMessage.warning(`標題最多 ${WORKOUT_TITLE_MAX_LENGTH} 字`)
      return null
    }
    if ([...note.value].length > WORKOUT_NOTE_MAX_LENGTH) {
      ElMessage.warning(`筆記最多 ${WORKOUT_NOTE_MAX_LENGTH} 字`)
      return null
    }
    let finalStartStr = ''
    let finalEndStr: string | null = null

    if (mode.value === 'live') {
      const start = liveStartTime.value || new Date()
      const end = new Date()

      finalStartStr = encodeDateToApiIsoUtc(start)
      finalEndStr = encodeDateToApiIsoUtc(end)
    } else {
      if (!manualDate.value || !manualStartTime.value) return null

      try {
        finalStartStr = encodeTpeYmdAndTimeToApiIsoUtc(manualDate.value, manualStartTime.value)

        const endTimeStr = manualEndTime.value || manualStartTime.value
        const endDateYmd = resolveManualEndDateYmd(
          manualDate.value,
          manualStartTime.value,
          endTimeStr,
        )
        if (mode.value !== 'edit' || manualEndTime.value) {
          finalEndStr = encodeTpeYmdAndTimeToApiIsoUtc(endDateYmd, endTimeStr)
        }
        if (mode.value === 'edit' && originalTimes) {
          const dateUnchanged = manualDate.value === toTpeCalendarDateYmd(originalTimes.start_time)
          if (
            dateUnchanged &&
            manualStartTime.value === formatUtcIsoToTpeHms(originalTimes.start_time)
          ) {
            finalStartStr = originalTimes.start_time
          }
          if (
            dateUnchanged &&
            originalTimes.end_time &&
            manualEndTime.value === formatUtcIsoToTpeHms(originalTimes.end_time)
          ) {
            finalEndStr = originalTimes.end_time
          }
        }
      } catch {
        ElMessage.warning('日期或時間格式無效，請重新輸入')
        return null
      }
    }

    const allSets: (CreateWorkoutSetData & { weight: number })[] = []
    activeExercises.value.forEach((ex) => {
      ex.sets.forEach((s) => {
        allSets.push({
          exercise_id: ex.exercise_id,
          weight: s.weight ?? 0,
          reps: s.reps,
          rpe: normalizeRpe(s.rpe),
          rest_seconds: s.rest_seconds,
        })
      })
    })

    if (allSets.length === 0) {
      ElMessage.warning('請至少加入一組動作')
      return null
    }
    if (
      allSets.some((s) => !Number.isInteger(s.reps) || s.reps <= 0 || s.reps > WORKOUT_REPS_MAX)
    ) {
      ElMessage.warning(`每組次數須為 1～${WORKOUT_REPS_MAX} 的整數`)
      return null
    }
    if (allSets.some((s) => !Number.isFinite(s.weight) || s.weight < 0)) {
      ElMessage.warning('每組重量須為大於或等於 0 的數字')
      return null
    }
    if (allSets.length > WORKOUT_SETS_MAX_PER_SESSION) {
      ElMessage.warning(`單次訓練最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組`)
      return null
    }

    const payload: CreateWorkoutLogData = {
      title: title.value,
      note: note.value,
      start_time: finalStartStr,
      end_time: finalEndStr,
      sets: allSets,
    }
    return mode.value === 'live' ? withStableLiveEnd(payload) : payload
  }

  // live 場次的 end_time 取按下送出的當下；內容沒變的重試必須沿用同一個值，
  // 否則 payload 變了就會換新 client_uuid，首次請求其實已成功時後端不會去重而多出一筆場次。
  let liveEndMemo: { key: string; endTime: string | null } | null = null
  const withStableLiveEnd = (payload: CreateWorkoutLogData): CreateWorkoutLogData => {
    const key = JSON.stringify({ ...payload, end_time: null })
    if (liveEndMemo?.key !== key) liveEndMemo = { key, endTime: payload.end_time ?? null }
    return { ...payload, end_time: liveEndMemo.endTime }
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
    totalSetCount,
    isSetsFull,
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
  }
}
