import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateWorkoutLogData, SessionExerciseItem, SessionSet } from '../types'
import { createExerciseItem, createWorkoutLog } from '../test/fixtures'
import WorkoutSessionManager from './WorkoutSessionManager.vue'

const mocks = vi.hoisted(() => ({
  addExercise: vi.fn(),
  addSet: vi.fn(),
  addTime: vi.fn(),
  importFromHistory: vi.fn(),
  loadFromLog: vi.fn(),
  preparePayload: vi.fn(),
  removeExercise: vi.fn(),
  removeSet: vi.fn(),
  resetSession: vi.fn(),
  setRestAlertMode: vi.fn(),
  startRest: vi.fn(),
  startTimer: vi.fn(),
  stopRest: vi.fn(),
  stopTimer: vi.fn(),
  unlockRestAlertAudio: vi.fn(),
  useRestAlertPreference: vi.fn(),
  useRestTimer: vi.fn(),
  useWorkoutSession: vi.fn(),
}))

vi.mock('../composables/useWorkoutSession', () => ({
  useWorkoutSession: () => mocks.useWorkoutSession(),
}))

vi.mock('../composables/useRestAlertPreference', () => ({
  useRestAlertPreference: () => mocks.useRestAlertPreference(),
}))

vi.mock('../composables/useRestTimer', () => ({
  useRestTimer: () => mocks.useRestTimer(),
}))

vi.mock('../utils/restAlertSound', () => ({
  unlockRestAlertAudio: mocks.unlockRestAlertAudio,
}))

const DrawerStub = defineComponent({
  name: 'ElDrawer',
  emits: { close: (): boolean => true },
  setup(_, { emit, slots }) {
    return () =>
      h('section', [
        h('button', { 'data-test': 'drawer-close', onClick: () => emit('close') }),
        slots.default?.(),
      ])
  },
})

const HeaderStub = defineComponent({
  name: 'SessionHeader',
  emits: {
    close: (): boolean => true,
    submit: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'header-close', onClick: () => emit('close') }),
        h('button', { 'data-test': 'header-submit', onClick: () => emit('submit') }),
      ])
  },
})

const BasicInfoStub = defineComponent({
  name: 'SessionBasicInfo',
  emits: { toggleMode: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'toggle-mode', onClick: () => emit('toggleMode') })
  },
})

const SessionExerciseStub = defineComponent({
  name: 'WorkoutSessionExercise',
  props: { exercise: { type: Object, required: true } },
  emits: {
    addSet: (): boolean => true,
    removeExercise: (): boolean => true,
    removeSet: (index: number): boolean => index >= 0,
    startRest: (set: object): boolean => Boolean(set),
  },
  setup(props, { emit }) {
    const exercise = props.exercise as SessionExerciseItem
    return () =>
      h('div', [
        h('button', {
          'data-test': 'start-rest',
          onClick: () => emit('startRest', exercise.sets[0] as SessionSet),
        }),
        h('button', { 'data-test': 'add-set', onClick: () => emit('addSet') }),
        h('button', { 'data-test': 'remove-set', onClick: () => emit('removeSet', 0) }),
        h('button', {
          'data-test': 'remove-exercise',
          onClick: () => emit('removeExercise'),
        }),
      ])
  },
})

const ExerciseSelectorStub = defineComponent({
  name: 'ExerciseSelectorDrawer',
  props: { visible: Boolean },
  emits: { select: (item: object): boolean => Boolean(item) },
  setup(props, { emit }) {
    return () =>
      props.visible
        ? h('button', {
            'data-test': 'select-exercise',
            onClick: () => emit('select', createExerciseItem()),
          })
        : null
  },
})

const HistorySelectorStub = defineComponent({
  name: 'WorkoutHistorySelector',
  props: { visible: Boolean },
  emits: { select: (log: object): boolean => Boolean(log) },
  setup(props, { emit }) {
    return () =>
      props.visible
        ? h('button', {
            'data-test': 'select-history',
            onClick: () => emit('select', createWorkoutLog()),
          })
        : null
  },
})

function createSessionSet(): SessionSet {
  return {
    _tempId: 1,
    exercise_id: 10,
    reps: 8,
    rest_seconds: 0,
    rpe: 8,
    weight: 80,
  }
}

function createSessionState(exercises: SessionExerciseItem[] = []): {
  activeExercises: ReturnType<typeof ref<SessionExerciseItem[]>>
  liveDuration: ReturnType<typeof ref<number>>
  liveStartTime: ReturnType<typeof ref<Date | null>>
  manualDate: ReturnType<typeof ref<string>>
  manualEndTime: ReturnType<typeof ref<string>>
  manualStartTime: ReturnType<typeof ref<string>>
  mode: ReturnType<typeof ref<'live' | 'manual' | 'edit'>>
  note: ReturnType<typeof ref<string>>
  title: ReturnType<typeof ref<string>>
} & Record<string, unknown> {
  const activeExercises = ref(exercises)
  return {
    activeExercises,
    addExercise: mocks.addExercise,
    addSet: mocks.addSet,
    importFromHistory: mocks.importFromHistory,
    isSetsFull: computed(() => false),
    liveDuration: ref(0),
    liveStartTime: ref<Date | null>(null),
    loadFromLog: mocks.loadFromLog,
    manualDate: ref(''),
    manualEndTime: ref(''),
    manualStartTime: ref(''),
    mode: ref<'live' | 'manual' | 'edit'>('live'),
    note: ref(''),
    preparePayload: mocks.preparePayload,
    removeExercise: mocks.removeExercise,
    removeSet: mocks.removeSet,
    resetSession: mocks.resetSession,
    startTimer: mocks.startTimer,
    stopTimer: mocks.stopTimer,
    title: ref('日常訓練'),
    totalSetCount: computed(() =>
      activeExercises.value.reduce((sum, exercise) => sum + exercise.sets.length, 0),
    ),
  }
}

function createTimerState(): {
  isRunning: ReturnType<typeof ref<boolean>>
  totalTime: ReturnType<typeof ref<number>>
} & Record<string, unknown> {
  const isRunning = ref(false)
  const totalTime = ref(90)
  mocks.startRest.mockImplementation((seconds: number) => {
    totalTime.value = seconds
    isRunning.value = true
  })
  mocks.stopRest.mockImplementation(() => {
    isRunning.value = false
  })
  mocks.addTime.mockImplementation((seconds: number) => {
    totalTime.value = Math.max(0, totalTime.value + seconds)
  })
  return {
    addTime: mocks.addTime,
    formattedTime: computed(() => '01:30'),
    isRunning,
    progress: computed(() => 20),
    startRest: mocks.startRest,
    stopRest: mocks.stopRest,
    totalTime,
  }
}

let sessionState: ReturnType<typeof createSessionState>
let timerState: ReturnType<typeof createTimerState>

function mountManager(
  options: {
    editData?: ReturnType<typeof createWorkoutLog> | null
    isSubmitting?: boolean
    recordDate?: string
    visible?: boolean
  } = {},
): ReturnType<typeof mount> {
  return mount(WorkoutSessionManager, {
    props: {
      defaultTitle: '胸部訓練',
      editData: options.editData ?? null,
      isSubmitting: options.isSubmitting ?? false,
      recordDate: options.recordDate ?? '2026-07-25',
      visible: options.visible ?? false,
    },
    global: {
      stubs: {
        ElDrawer: DrawerStub,
        ElIcon: true,
        ExerciseSelectorDrawer: ExerciseSelectorStub,
        SessionBasicInfo: BasicInfoStub,
        SessionHeader: HeaderStub,
        Transition: false,
        WorkoutHistorySelector: HistorySelectorStub,
        WorkoutSessionExercise: SessionExerciseStub,
      },
    },
  })
}

describe('WorkoutSessionManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 12))
    sessionState = createSessionState()
    timerState = createTimerState()
    mocks.preparePayload.mockReturnValue(null)
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    mocks.useRestAlertPreference.mockReturnValue({
      restAlertMode: ref('both'),
      setRestAlertMode: mocks.setRestAlertMode,
    })
    mocks.useRestTimer.mockReturnValue(timerState)
    mocks.unlockRestAlertAudio.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('今天的新訓練使用 live mode；非今天使用 manual 預設時段', async () => {
    const live = mountManager()
    await live.setProps({ visible: true })
    expect(mocks.resetSession).toHaveBeenCalledTimes(1)
    expect(sessionState.title.value).toBe('胸部訓練')
    expect(sessionState.mode.value).toBe('live')
    expect(mocks.startTimer).toHaveBeenCalledTimes(1)
    live.unmount()

    sessionState = createSessionState()
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    const manual = mountManager({ recordDate: '2026-07-20' })
    await manual.setProps({ visible: true })
    expect(sessionState.mode.value).toBe('manual')
    expect(sessionState.manualDate.value).toBe('2026-07-20')
    expect(sessionState.manualStartTime.value).toBe('12:00')
    expect(sessionState.manualEndTime.value).toBe('13:00')
    manual.unmount()
  })

  it('編輯既有紀錄時載入資料並以台北時間保留秒數', async () => {
    const log = createWorkoutLog({
      end_time: '2026-07-25T03:00:07Z',
      start_time: '2026-07-25T02:00:03Z',
    })
    const wrapper = mountManager({ editData: log })
    await wrapper.setProps({ visible: true })

    expect(sessionState.mode.value).toBe('edit')
    expect(mocks.stopTimer).toHaveBeenCalled()
    expect(mocks.loadFromLog).toHaveBeenCalledWith(log)
    expect(sessionState.manualDate.value).toBe('2026-07-25')
    expect(sessionState.manualStartTime.value).toBe('10:00:03')
    expect(sessionState.manualEndTime.value).toBe('11:00:07')
  })

  it('S27：編輯沒有 end_time 的紀錄維持空值，不預填現在', async () => {
    const wrapper = mountManager({ editData: createWorkoutLog({ end_time: null }) })
    await wrapper.setProps({ visible: true })
    expect(sessionState.manualEndTime.value).toBe('')
    wrapper.unmount()
  })

  it('WorkoutSessionExercise 的 :key 綁定使用穩定的 exercise._tempId，而非陣列 index', () => {
    sessionState = createSessionState([
      { _tempId: 501, exercise_id: 10, name: '深蹲', part: '腿', sets: [createSessionSet()] },
      {
        _tempId: 902,
        exercise_id: 11,
        name: '硬舉',
        part: '背',
        sets: [{ ...createSessionSet(), _tempId: 2, exercise_id: 11 }],
      },
    ])
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    const wrapper = mountManager()

    const exerciseNodes = wrapper.findAllComponents(SessionExerciseStub)
    expect(exerciseNodes.map((node) => node.vm.$.vnode.key)).toEqual([501, 902])
  })

  it('可新增動作、匯入歷史並委派對應 composable', async () => {
    const wrapper = mountManager()
    const buttons = wrapper.findAll('button')
    await buttons.find((button) => button.text().includes('新增動作'))?.trigger('click')
    await wrapper.get('[data-test="select-exercise"]').trigger('click')
    await buttons.find((button) => button.text().includes('匯入紀錄'))?.trigger('click')
    await wrapper.get('[data-test="select-history"]').trigger('click')

    expect(mocks.addExercise).toHaveBeenCalledWith(expect.objectContaining({ id: 10 }))
    expect(mocks.importFromHistory).toHaveBeenCalledWith(expect.objectContaining({ id: 100 }))
  })

  it('開始組休會解鎖音效、寫入秒數，調整與停止控制 timer', async () => {
    const set = createSessionSet()
    sessionState = createSessionState([
      { _tempId: 1, exercise_id: 10, name: '深蹲', part: '腿', sets: [set] },
    ])
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    const wrapper = mountManager()

    await wrapper.get('[data-test="start-rest"]').trigger('click')
    await nextTick()
    expect(mocks.unlockRestAlertAudio).toHaveBeenCalledTimes(1)
    expect(mocks.startRest).toHaveBeenCalledWith(90)
    expect(set.rest_seconds).toBe(90)
    expect(wrapper.get('[role="timer"]').attributes('aria-label')).toBe('組休剩餘時間')

    const plus = wrapper.findAll('button').find((button) => button.text() === '+30s')
    await plus?.trigger('click')
    expect(set.rest_seconds).toBe(120)
    await wrapper.get('button[aria-label="停止組休計時"]').trigger('click')
    expect(mocks.stopRest).toHaveBeenCalled()
  })

  it('只在 payload 有效時停止計時並送出；關閉同步更新 visible', async () => {
    const payload: CreateWorkoutLogData = {
      end_time: '2026-07-25T03:00:00.000Z',
      sets: [{ exercise_id: 10, reps: 8 }],
      start_time: '2026-07-25T02:00:00.000Z',
      title: '腿部訓練',
    }
    mocks.preparePayload.mockReturnValue(payload)
    const wrapper = mountManager()

    await wrapper.get('[data-test="header-submit"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual([payload])
    expect(mocks.stopTimer).toHaveBeenCalled()
    expect(mocks.stopRest).toHaveBeenCalled()

    await wrapper.get('[data-test="header-close"]').trigger('click')
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('live submit 失敗解除 submitting 後恢復 wall-clock timer', async () => {
    const wrapper = mountManager()
    await wrapper.setProps({ visible: true })
    mocks.startTimer.mockClear()

    await wrapper.setProps({ isSubmitting: true })
    await wrapper.setProps({ isSubmitting: false })
    expect(mocks.startTimer).toHaveBeenCalledTimes(1)
  })
})
