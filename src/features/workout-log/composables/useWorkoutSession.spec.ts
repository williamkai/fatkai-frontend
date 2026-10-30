import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  WORKOUT_NOTE_MAX_LENGTH,
  WORKOUT_SETS_MAX_PER_SESSION,
} from '@/features/workout-log/constants'
import type { ExerciseItem } from '@/features/exercise-library/types'
import type { WorkoutDraft } from '@/features/workout-log/types'
import type { SessionSet, WorkoutLogItem } from '../types'
import { useWorkoutSession, type UseWorkoutSessionReturn } from './useWorkoutSession'

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
  listOfflineByServerIds: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
    warning: mocks.warning,
  },
}))

vi.mock('@/features/exercise-library/composables/useExerciseCatalogSync', () => ({
  useExerciseCatalogSync: () => ({
    listOfflineByServerIds: mocks.listOfflineByServerIds,
  }),
}))

function createExercise(overrides: Partial<ExerciseItem> = {}): ExerciseItem {
  return {
    id: 1,
    client_uuid: 'exercise-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    name: '深蹲',
    part: '腿',
    exercise_type: '重量訓練',
    description: null,
    image_url: null,
    is_public: true,
    creator_id: null,
    parent_id: null,
    ...overrides,
  }
}

function createSet(
  id: number,
  exerciseId: number,
  exerciseName: string,
  setOrder: number,
): WorkoutLogItem['sets'][number] {
  return {
    id,
    session_id: 9,
    exercise_id: exerciseId,
    set_order: setOrder,
    weight: 100,
    reps: 5,
    rpe: 8,
    rest_seconds: 90,
    exercise_name: exerciseName,
    exercise_part: '腿',
  }
}

function createWorkoutLog(overrides: Partial<WorkoutLogItem> = {}): WorkoutLogItem {
  return {
    id: 9,
    client_uuid: 'workout-log-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    user_id: 1,
    title: '腿部訓練',
    note: '課表',
    start_time: '2026-07-25T04:00:00Z',
    end_time: '2026-07-25T05:00:00Z',
    total_volume: 1000,
    duration_minutes: 60,
    sets: [createSet(2, 1, '深蹲', 2), createSet(1, 1, '深蹲', 1), createSet(3, 2, '硬舉', 3)],
    ...overrides,
  }
}

interface MountedWorkoutSession {
  state: UseWorkoutSessionReturn
  unmount: () => void
}

function mountWorkoutSession(): MountedWorkoutSession {
  let captured: UseWorkoutSessionReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useWorkoutSession()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Workout Session composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

function createDraft(overrides: Partial<WorkoutDraft> = {}): WorkoutDraft {
  const set = {
    exercise_id: 10,
    exercise_name: '臥推',
    exercise_part: '胸',
    exercise_image_url: null,
    reps: 8,
    weight: 60,
    rpe: null,
    rest_seconds: 120,
    note: '慢下',
  }
  return {
    relationship_id: 3,
    training_date: '2026-10-05',
    source: 'program',
    title: '推日',
    note: '教練備註不應寫入學員紀錄',
    sets: [
      set,
      { ...set, reps: 6, weight: null },
      { ...set, exercise_id: 11, exercise_name: '肩推' },
    ],
    unavailable_exercises: [],
    ...overrides,
  }
}

describe('useWorkoutSession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.listOfflineByServerIds.mockResolvedValue([])
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-25T04:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('加入動作建立預設組，新增組時複製上一組數值', () => {
    const { state, unmount } = mountWorkoutSession()

    state.addExercise(createExercise())
    state.activeExercises.value[0]!.sets[0]!.weight = 80
    state.activeExercises.value[0]!.sets[0]!.reps = 8
    state.addSet(0)

    expect(state.totalSetCount.value).toBe(2)
    expect(state.activeExercises.value[0]?.sets[1]).toMatchObject({
      exercise_id: 1,
      weight: 80,
      reps: 8,
      rpe: 8,
      rest_seconds: 0,
    })
    expect(mocks.success).toHaveBeenCalledWith({
      message: '已加入：深蹲',
      grouping: true,
    })
    unmount()
  })

  it('達到 Session sets 上限後拒絕新增動作或組', () => {
    const { state, unmount } = mountWorkoutSession()
    const sets: SessionSet[] = Array.from({ length: WORKOUT_SETS_MAX_PER_SESSION }, (_, index) => ({
      _tempId: index + 1,
      exercise_id: 1,
      weight: 0,
      reps: 1,
      rpe: 8,
      rest_seconds: 0,
    }))
    state.activeExercises.value = [
      {
        _tempId: 1,
        exercise_id: 1,
        name: '深蹲',
        part: '腿',
        sets,
      },
    ]

    state.addSet(0)
    state.addExercise(createExercise({ id: 2, name: '硬舉' }))

    expect(state.isSetsFull.value).toBe(true)
    expect(state.totalSetCount.value).toBe(WORKOUT_SETS_MAX_PER_SESSION)
    expect(state.activeExercises.value).toHaveLength(1)
    expect(mocks.warning).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('載入歷史依 set_order 排序分組；匯入時 rest 歸零且保留自訂標題', async () => {
    mocks.listOfflineByServerIds.mockResolvedValue([
      { serverId: 1, imageUrl: 'http://example.com/squat.png' },
    ])
    const { state, unmount } = mountWorkoutSession()
    const log = createWorkoutLog()

    await state.loadFromLog(log)
    // 回歸測試：改用 listOfflineByServerIds 依 serverId 索引查詢，只查缺圖片的 exercise id，
    // 不再對整個本地目錄鏡像表做全表掃描。
    expect(mocks.listOfflineByServerIds).toHaveBeenCalledWith([1, 2])
    expect(state.activeExercises.value.map((exercise) => exercise.exercise_id)).toEqual([1, 2])
    expect(state.activeExercises.value[0]?.sets.map((set) => set.set_order)).toEqual([1, 2])
    expect(state.title.value).toBe('腿部訓練')
    // exercise_id 1 在本地目錄快取查得到 → 補上 image_url；exercise_id 2 查不到 → 維持 null
    expect(state.activeExercises.value[0]?.image_url).toBe('http://example.com/squat.png')
    expect(state.activeExercises.value[1]?.image_url).toBeNull()

    state.resetSession()
    state.title.value = '我的組合'
    await state.importFromHistory(log)

    expect(state.title.value).toBe('我的組合')
    expect(
      state.activeExercises.value.flatMap((exercise) =>
        exercise.sets.map((set) => set.rest_seconds),
      ),
    ).toEqual([0, 0, 0])
    expect(mocks.success).toHaveBeenCalledWith('歷史課表匯入成功')
    unmount()
  })

  it('歷史與教練 A、B、A 順序重新載入後仍是三張動作卡', async () => {
    const { state, unmount } = mountWorkoutSession()
    await state.loadFromLog(
      createWorkoutLog({
        sets: [createSet(1, 1, 'A', 1), createSet(2, 2, 'B', 2), createSet(3, 1, 'A', 3)],
      }),
    )
    expect(state.activeExercises.value.map((exercise) => exercise.exercise_id)).toEqual([1, 2, 1])
    expect(state.preparePayload()?.sets?.map((set) => set.exercise_id)).toEqual([1, 2, 1])
    state.resetSession()
    const set = createDraft().sets[0]!
    state.importFromCoachDraft(createDraft({ sets: [set, { ...set, exercise_id: 11 }, set] }))
    expect(state.activeExercises.value.map((exercise) => exercise.exercise_id)).toEqual([
      10, 11, 10,
    ])
    unmount()
  })

  it('exercise_image_url 由後端 API 提供時優先採用，且不觸發本地目錄快取查詢', async () => {
    const { state, unmount } = mountWorkoutSession()
    const log = createWorkoutLog({
      sets: [
        { ...createSet(2, 1, '深蹲', 2), exercise_image_url: 'http://example.com/squat-api.png' },
        { ...createSet(1, 1, '深蹲', 1), exercise_image_url: 'http://example.com/squat-api.png' },
        // 動作本身沒有設定圖片：API 明確給 null，不該被本地快取覆蓋，也不該觸發本地查詢
        { ...createSet(3, 2, '硬舉', 3), exercise_image_url: null },
      ],
    })

    await state.loadFromLog(log)

    expect(state.activeExercises.value[0]?.image_url).toBe('http://example.com/squat-api.png')
    expect(state.activeExercises.value[1]?.image_url).toBeNull()
    expect(mocks.listOfflineByServerIds).not.toHaveBeenCalled()
    unmount()
  })

  it('本地目錄快取查詢失敗時靜默退回部位圖示，不讓 loadFromLog 整個 reject', async () => {
    // 回歸測試：loadFromLog 是從 WorkoutSessionManager.vue 用 void 呼叫的 fire-and-forget，
    // 若這裡 reject 會變成 unhandled rejection、畫面靜默不顯示任何動作，且完全沒有錯誤提示。
    mocks.listOfflineByServerIds.mockRejectedValue(new Error('IndexedDB blocked'))
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { state, unmount } = mountWorkoutSession()
    const log = createWorkoutLog()

    await expect(state.loadFromLog(log)).resolves.toBeUndefined()

    expect(state.activeExercises.value.map((exercise) => exercise.exercise_id)).toEqual([1, 2])
    expect(state.activeExercises.value[0]?.image_url).toBeNull()
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '讀取本地動作目錄快取失敗，動作圖片將退回部位圖示',
      expect.any(Error),
    )
    consoleErrorSpy.mockRestore()
    unmount()
  })

  it('快速連續呼叫 loadFromLog 時，較舊呼叫晚於較新呼叫完成不應覆蓋畫面', async () => {
    // 回歸測試：WorkoutSessionManager.vue 用 void loadFromLog(...) fire-and-forget 呼叫，
    // 快速切換編輯不同訓練紀錄時，較舊呼叫的本地圖片查詢理論上可能晚於較新呼叫完成，
    // 若沒有 request id 保護，舊資料會覆蓋掉畫面上較新的資料。
    let resolveFirst: (records: { serverId: number; imageUrl: string | null }[]) => void = () => {}
    let resolveSecond: (records: { serverId: number; imageUrl: string | null }[]) => void = () => {}
    mocks.listOfflineByServerIds
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockImplementationOnce(() => new Promise((resolve) => (resolveSecond = resolve)))

    const { state, unmount } = mountWorkoutSession()
    const logA = createWorkoutLog({ title: 'A 課表', sets: [createSet(1, 1, '深蹲', 1)] })
    const logB = createWorkoutLog({ title: 'B 課表', sets: [createSet(2, 2, '硬舉', 1)] })

    const callA = state.loadFromLog(logA)
    const callB = state.loadFromLog(logB)

    resolveSecond([])
    await callB
    resolveFirst([])
    await callA

    expect(state.title.value).toBe('B 課表')
    expect(state.activeExercises.value.map((exercise) => exercise.exercise_id)).toEqual([2])
    unmount()
  })

  it('載入歷史尚未完成就 resetSession（關閉／開新場次），晚到的舊結果不會填進新場次', async () => {
    let resolveLoad: (records: { serverId: number; imageUrl: string | null }[]) => void = () => {}
    mocks.listOfflineByServerIds.mockImplementationOnce(
      () => new Promise((resolve) => (resolveLoad = resolve)),
    )
    const { state, unmount } = mountWorkoutSession()
    const log = createWorkoutLog({ title: '舊場次', sets: [createSet(1, 1, '深蹲', 1)] })

    const pending = state.loadFromLog(log)
    state.resetSession() // 使用者關閉並開了新的空白場次
    state.title.value = '新場次'
    resolveLoad([])
    await pending

    expect(state.title.value).toBe('新場次')
    expect(state.activeExercises.value).toEqual([])
    unmount()
  })

  it('live 模式內容不變的重試沿用同一個 end_time，內容改變或重設場次才重新取時間', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-07-25T10:00:00Z'))
      const { state, unmount } = mountWorkoutSession()
      state.liveStartTime.value = new Date('2026-07-25T09:00:00Z')
      state.addExercise(createExercise())

      const first = state.preparePayload()
      vi.setSystemTime(new Date('2026-07-25T10:00:30Z'))
      const retry = state.preparePayload()

      expect(first?.end_time).toBe('2026-07-25T10:00:00.000Z')
      expect(retry?.end_time).toBe(first?.end_time)

      state.title.value = '改過的標題'
      expect(state.preparePayload()?.end_time).toBe('2026-07-25T10:00:30.000Z')
      unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('手動跨午夜 Session 產生正確 UTC payload 並移除內部 temp id', () => {
    const { state, unmount } = mountWorkoutSession()
    state.mode.value = 'manual'
    state.manualDate.value = '2026-07-25'
    state.manualStartTime.value = '23:30'
    state.manualEndTime.value = '01:00'
    state.addExercise(createExercise())

    const payload = state.preparePayload()

    expect(payload).toEqual({
      title: '日常訓練',
      note: '',
      start_time: '2026-07-25T15:30:00.000Z',
      end_time: '2026-07-25T17:00:00.000Z',
      sets: [
        {
          exercise_id: 1,
          weight: 0,
          reps: 1,
          rpe: 8,
          rest_seconds: 0,
        },
      ],
    })
    unmount()
  })

  it('只改訓練內容保留原始秒數、毫秒與空白結束時間', async () => {
    const { state, unmount } = mountWorkoutSession()
    const log = createWorkoutLog({ start_time: '2026-07-25T04:00:07.123Z', end_time: null })
    await state.loadFromLog(log)
    state.mode.value = 'edit'
    state.manualDate.value = '2026-07-25'
    state.manualStartTime.value = '12:00:07'
    state.manualEndTime.value = ''
    expect(state.preparePayload()).toMatchObject({ start_time: log.start_time, end_time: null })
    unmount()
  })

  it('缺少手動時間、沒有動作或 reps<=0 時拒絕 payload', () => {
    const { state, unmount } = mountWorkoutSession()
    state.mode.value = 'manual'
    expect(state.preparePayload()).toBeNull()

    state.manualDate.value = '2026-07-25'
    state.manualStartTime.value = '12:00'
    expect(state.preparePayload()).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith('請至少加入一組動作')

    state.addExercise(createExercise())
    state.activeExercises.value[0]!.sets[0]!.reps = 0
    expect(state.preparePayload()).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('每組次數須為'))
    unmount()
  })

  it('長標題、長筆記與非整數次數都拒絕送出，清空重量沿用 0', () => {
    const { state, unmount } = mountWorkoutSession()
    state.addExercise(createExercise())
    state.title.value = '題'.repeat(101)
    expect(state.preparePayload()).toBeNull()
    state.title.value = '有效標題'
    state.note.value = '註'.repeat(1001)
    expect(state.preparePayload()).toBeNull()
    state.note.value = ''
    const set = state.activeExercises.value[0]!.sets[0]!
    for (const reps of [2.5, Number.NaN, 2147483648]) {
      set.reps = reps
      expect(state.preparePayload()).toBeNull()
    }
    set.reps = 1
    Object.assign(set, { weight: null })
    expect(state.preparePayload()?.sets?.[0]?.weight).toBe(0)
    set.weight = -1
    expect(state.preparePayload()).toBeNull()
    unmount()
  })

  it('手動日期／時間格式無效時，preparePayload 攔截拋出例外並回傳 null', () => {
    const { state, unmount } = mountWorkoutSession()
    state.mode.value = 'manual'
    state.manualDate.value = '2026-07-25'
    state.manualStartTime.value = '25:99'
    state.addExercise(createExercise())

    expect(state.preparePayload()).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith('日期或時間格式無效，請重新輸入')
    unmount()
  })

  it('live timer 依 wall clock 更新，停止、重設與卸載都清除 interval', () => {
    const first = mountWorkoutSession()
    first.state.startTimer()
    vi.advanceTimersByTime(3500)
    expect(first.state.liveDuration.value).toBe(3)
    first.state.resetSession()
    vi.advanceTimersByTime(2000)
    expect(first.state.liveDuration.value).toBe(0)
    expect(first.state.liveStartTime.value).toBeNull()
    first.unmount()

    const second = mountWorkoutSession()
    second.state.startTimer()
    second.unmount()
    vi.advanceTimersByTime(2000)
    expect(second.state.liveDuration.value).toBe(0)
  })
  describe('importFromCoachDraft', () => {
    it('依動作分組追加目標，建議組休寫進備註、實際組休歸零，其他教練備註不匯入', () => {
      const { state, unmount } = mountWorkoutSession()
      state.resetSession()
      state.importFromCoachDraft(createDraft())

      expect(state.activeExercises.value.map((ex) => ex.exercise_id)).toEqual([10, 11])
      const sets = state.activeExercises.value[0]?.sets ?? []
      // 目標重量為空時沿用既有預設 0，RPE 為空沿用預設 8
      expect(sets.map((set) => [set.weight, set.reps, set.rpe, set.rest_seconds])).toEqual([
        [60, 8, 8, 0],
        [0, 6, 8, 0],
      ])
      expect(state.title.value).toBe('推日')
      expect(state.note.value).toBe('【教練建議組休】臥推：120 秒\n【教練建議組休】肩推：120 秒')
      expect(state.preparePayload()?.sets?.every((set) => set.rest_seconds === 0)).toBe(true)
      expect(mocks.success).toHaveBeenCalledWith('教練課表匯入成功')
      unmount()
    })

    it('各組建議不同時標示組號，未指定的組不補值，0 秒保留', () => {
      const { state, unmount } = mountWorkoutSession()
      const set = createDraft().sets[0]!
      state.importFromCoachDraft(
        createDraft({
          sets: [
            { ...set, rest_seconds: 90 },
            { ...set, rest_seconds: null },
            { ...set, rest_seconds: 60 },
            { ...set, rest_seconds: 0 },
          ],
        }),
      )
      expect(state.note.value).toBe(
        '【教練建議組休】臥推：第 1 組 90 秒；第 3 組 60 秒；第 4 組 0 秒',
      )
      expect(state.activeExercises.value[0]?.sets.every((item) => item.rest_seconds === 0)).toBe(
        true,
      )
      unmount()
    })

    it('保留學員筆記，重複匯入不重複追加相同建議；未設定組休不加備註', () => {
      const { state, unmount } = mountWorkoutSession()
      state.note.value = '今天狀態很好'
      const draft = createDraft()
      state.importFromCoachDraft(draft)
      state.importFromCoachDraft(draft)
      expect(state.note.value).toBe(
        '今天狀態很好\n【教練建議組休】臥推：120 秒\n【教練建議組休】肩推：120 秒',
      )
      const noteBefore = state.note.value
      state.importFromCoachDraft(createDraft({ sets: [{ ...draft.sets[0]!, rest_seconds: null }] }))
      expect(state.note.value).toBe(noteBefore)
      unmount()
    })

    it('建議組休讓備註超出後端上限時，不部分修改課表或截斷學員笔記', () => {
      const { state, unmount } = mountWorkoutSession()
      state.note.value = '原'.repeat(WORKOUT_NOTE_MAX_LENGTH)
      const titleBefore = state.title.value
      state.importFromCoachDraft(createDraft())
      expect(state.note.value).toBe('原'.repeat(WORKOUT_NOTE_MAX_LENGTH))
      expect(state.title.value).toBe(titleBefore)
      expect(state.activeExercises.value).toEqual([])
      expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('備註將超過'))
      expect(mocks.success).not.toHaveBeenCalled()
      unmount()
    })

    it('已自訂標題時不覆蓋；可與既有動作混合追加', () => {
      const { state, unmount } = mountWorkoutSession()
      state.resetSession()
      state.title.value = '我的訓練'
      state.addExercise(createExercise({ id: 99, name: '引體向上' }))
      state.importFromCoachDraft(createDraft())

      expect(state.title.value).toBe('我的訓練')
      expect(state.activeExercises.value.map((ex) => ex.exercise_id)).toEqual([99, 10, 11])
      unmount()
    })

    it('動作已被刪除而略過時提醒學員重新選擇', () => {
      const { state, unmount } = mountWorkoutSession()
      state.resetSession()
      state.importFromCoachDraft(createDraft({ unavailable_exercises: ['已刪除動作'] }))
      expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('已刪除動作'))
      unmount()
    })

    it('匯入後超過單次組數上限時拒絕，不加入任何動作', () => {
      const { state, unmount } = mountWorkoutSession()
      state.resetSession()
      const draft = createDraft()
      const oversized = Array.from({ length: WORKOUT_SETS_MAX_PER_SESSION + 1 }, () => ({
        ...draft.sets[0]!,
      }))
      state.importFromCoachDraft({ ...draft, sets: oversized })

      expect(state.activeExercises.value).toEqual([])
      expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('最多'))
      unmount()
    })
  })
})
