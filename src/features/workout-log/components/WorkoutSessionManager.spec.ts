import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateWorkoutLogData, SessionExerciseItem, SessionSet, WorkoutDraft } from '../types'
import type { UseWorkoutSessionReturn } from '../composables/useWorkoutSession'
import type { RestAlertMode } from '../composables/useRestAlertPreference'
import type { UseRestTimerOptions, UseRestTimerReturn } from '../composables/useRestTimer'
import { createExerciseItem, createWorkoutLog } from '../test/fixtures'
import WorkoutSessionManager from './WorkoutSessionManager.vue'

const mocks = vi.hoisted(() => ({
  addExercise: vi.fn(),
  addSet: vi.fn(),
  addTime: vi.fn(),
  importFromHistory: vi.fn(),
  importFromCoachDraft: vi.fn(),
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
  useRestTimer: (options: UseRestTimerOptions): UseRestTimerReturn => mocks.useRestTimer(options),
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
  props: ['mode', 'liveDuration', 'manualDate', 'totalSetCount', 'isSubmitting'],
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
  props: ['title', 'note', 'defaultRest', 'restAlertMode', 'date', 'startTime', 'endTime', 'mode'],
  emits: [
    'toggleMode',
    'update:title',
    'update:note',
    'update:defaultRest',
    'update:restAlertMode',
    'update:date',
    'update:startTime',
    'update:endTime',
  ],
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'toggle-mode', onClick: () => emit('toggleMode') })
  },
})

const SessionExerciseStub = defineComponent({
  name: 'WorkoutSessionExercise',
  props: { exercise: { type: Object, required: true }, index: Number, disableAddSet: Boolean },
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
  emits: {
    select: (item: object): boolean => Boolean(item),
    'update:visible': (visible: boolean): boolean => typeof visible === 'boolean',
  },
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
  emits: {
    select: (log: object): boolean => Boolean(log),
    'update:visible': (visible: boolean): boolean => typeof visible === 'boolean',
  },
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

const CoachSelectorStub = defineComponent({
  name: 'CoachTrainingSelector',
  props: { visible: Boolean },
  emits: ['select', 'update:visible'],
  setup() {
    return () => h('div')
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

function createSessionState(exercises: SessionExerciseItem[] = []): UseWorkoutSessionReturn {
  const activeExercises = ref(exercises)
  return {
    activeExercises,
    addExercise: mocks.addExercise,
    addSet: mocks.addSet,
    importFromHistory: mocks.importFromHistory,
    importFromCoachDraft: mocks.importFromCoachDraft,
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

function createTimerState(): UseRestTimerReturn {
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
    timeLeft: ref(90),
    progress: computed(() => 20),
    startRest: mocks.startRest,
    stopRest: mocks.stopRest,
    totalTime,
  }
}

let sessionState: ReturnType<typeof createSessionState>
let timerState: ReturnType<typeof createTimerState>
let restAlertMode: ReturnType<typeof ref<RestAlertMode>>
const wrappers: ReturnType<typeof mount>[] = []

function mountManager(
  options: {
    editData?: ReturnType<typeof createWorkoutLog> | null
    isSubmitting?: boolean
    recordDate?: string
    visible?: boolean
    defaultTitle?: string
  } = {},
): ReturnType<typeof mount> {
  const wrapper = mount(WorkoutSessionManager, {
    props: {
      defaultTitle: options.defaultTitle ?? '胸部訓練',
      editData: options.editData ?? null,
      isSubmitting: options.isSubmitting ?? false,
      recordDate: options.recordDate ?? '2026-07-25',
      visible: options.visible ?? false,
    },
    global: {
      stubs: {
        ElDrawer: DrawerStub,
        ElIcon: true,
        CoachTrainingSelector: CoachSelectorStub,
        ExerciseSelectorDrawer: ExerciseSelectorStub,
        SessionBasicInfo: BasicInfoStub,
        SessionHeader: HeaderStub,
        Transition: false,
        WorkoutHistorySelector: HistorySelectorStub,
        WorkoutSessionExercise: SessionExerciseStub,
      },
    },
  })
  wrappers.push(wrapper)
  return wrapper
}

describe('WorkoutSessionManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 25, 12))
    sessionState = createSessionState()
    timerState = createTimerState()
    restAlertMode = ref<RestAlertMode>('both')
    mocks.preparePayload.mockReturnValue(null)
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    mocks.useRestAlertPreference.mockReturnValue({
      restAlertMode,
      setRestAlertMode: mocks.setRestAlertMode,
    })
    mocks.useRestTimer.mockReturnValue(timerState)
    mocks.unlockRestAlertAudio.mockResolvedValue(undefined)
  })

  afterEach(() => {
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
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

  it('編輯沒有 end_time 的紀錄維持空值，不預填現在', async () => {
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

  it('空白標題與日期使用預設值，關閉時停止訓練與休息計時', async () => {
    const wrapper = mountManager({ defaultTitle: '', recordDate: '' })
    await wrapper.setProps({ visible: true })

    expect(sessionState.title.value).toBe('日常訓練')
    expect(sessionState.manualDate.value).toBe('2026-07-25')
    expect(wrapper.text()).toContain('尚未加入任何動作')
    expect(wrapper.text()).toContain('計時中...')
    expect(wrapper.findComponent(HeaderStub).props()).toMatchObject({
      mode: 'live',
      totalSetCount: 0,
      isSubmitting: false,
    })

    await wrapper.setProps({ visible: false })
    expect(mocks.stopTimer).toHaveBeenCalledTimes(1)
    expect(mocks.stopRest).toHaveBeenCalledTimes(1)
    await wrapper.get('[data-test="drawer-close"]').trigger('click')
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it.each([
    { startTime: null, expectedStart: '12:00:00' },
    { startTime: new Date('2026-07-25T03:45:06Z'), expectedStart: '11:45:06' },
  ])(
    '即時切手動保留開始時間 $expectedStart，切回即時重新計時',
    async ({ startTime, expectedStart }) => {
      const wrapper = mountManager()
      sessionState.liveStartTime.value = startTime
      sessionState.liveDuration.value = 500

      await wrapper.get('[data-test="toggle-mode"]').trigger('click')
      expect(mocks.stopTimer).toHaveBeenCalledTimes(1)
      expect(sessionState.mode.value).toBe('manual')
      expect(sessionState.manualDate.value).toBe('2026-07-25')
      expect(sessionState.manualStartTime.value).toBe(expectedStart)
      expect(sessionState.manualEndTime.value).toBe('12:00:00')
      expect(wrapper.text()).not.toContain('計時中...')

      await wrapper.get('[data-test="toggle-mode"]').trigger('click')
      expect(sessionState.mode.value).toBe('live')
      expect(sessionState.liveStartTime.value?.toISOString()).toBe('2026-07-25T04:00:00.000Z')
      expect(sessionState.liveDuration.value).toBe(0)
      expect(mocks.startTimer).toHaveBeenCalledTimes(1)
    },
  )

  it('編輯模式不接受模式切換，手動或已關閉的表單解除 submitting 不重啟計時', async () => {
    const wrapper = mountManager({ editData: createWorkoutLog() })
    await wrapper.setProps({ visible: true })
    mocks.stopTimer.mockClear()

    await wrapper.get('[data-test="toggle-mode"]').trigger('click')
    expect(sessionState.mode.value).toBe('edit')
    expect(mocks.stopTimer).not.toHaveBeenCalled()
    expect(mocks.startTimer).not.toHaveBeenCalled()

    sessionState.mode.value = 'manual'
    await wrapper.setProps({ isSubmitting: true })
    await wrapper.setProps({ isSubmitting: false })
    expect(mocks.startTimer).not.toHaveBeenCalled()

    sessionState.mode.value = 'live'
    await wrapper.setProps({ visible: false, isSubmitting: true })
    await wrapper.setProps({ isSubmitting: false })
    expect(mocks.startTimer).not.toHaveBeenCalled()
  })

  it('基本欄位雙向同步，休息秒數與通知模式傳到計時器與偏好 composable', async () => {
    const set = createSessionSet()
    sessionState = createSessionState([
      { _tempId: 1, exercise_id: 10, name: '深蹲', part: '腿', sets: [set] },
    ])
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    const wrapper = mountManager()
    const form = wrapper.findComponent(BasicInfoStub)

    form.vm.$emit('update:title', '腿日')
    form.vm.$emit('update:note', '保持姿勢')
    form.vm.$emit('update:date', '2026-07-24')
    form.vm.$emit('update:startTime', '10:00:01')
    form.vm.$emit('update:endTime', '11:30:02')
    form.vm.$emit('update:defaultRest', 120)
    form.vm.$emit('update:restAlertMode', 'off')
    await nextTick()

    expect(sessionState.title.value).toBe('腿日')
    expect(sessionState.note.value).toBe('保持姿勢')
    expect(sessionState.manualDate.value).toBe('2026-07-24')
    expect(sessionState.manualStartTime.value).toBe('10:00:01')
    expect(sessionState.manualEndTime.value).toBe('11:30:02')
    expect(form.props('defaultRest')).toBe(120)
    expect(mocks.setRestAlertMode).toHaveBeenCalledWith('off')
    restAlertMode.value = 'sound'
    await nextTick()
    expect(form.props('restAlertMode')).toBe('sound')
    const timerOptions = mocks.useRestTimer.mock.calls[0]?.[0] as {
      getAlertMode: () => RestAlertMode
    }
    expect(timerOptions.getAlertMode()).toBe('sound')

    await wrapper.get('[data-test="start-rest"]').trigger('click')
    expect(mocks.startRest).toHaveBeenCalledWith(120)
    expect(set.rest_seconds).toBe(120)
    const minus = wrapper.findAll('button').find((button) => button.text() === '-10s')
    if (!minus) throw new Error('Missing rest decrement button')
    await minus.trigger('click')
    expect(mocks.addTime).toHaveBeenCalledWith(-10)
    expect(set.rest_seconds).toBe(110)
  })

  it('動作列依目前索引新增與刪除組數，滿組狀態與總組數傳給子元件', async () => {
    sessionState = createSessionState([
      { _tempId: 1, exercise_id: 10, name: '深蹲', part: '腿', sets: [createSessionSet()] },
      { _tempId: 2, exercise_id: 11, name: '硬舉', part: '背', sets: [createSessionSet()] },
    ])
    sessionState.isSetsFull = computed(() => true)
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    const wrapper = mountManager()
    const second = wrapper.findAllComponents(SessionExerciseStub)[1]!

    expect(second.props()).toMatchObject({ index: 1, disableAddSet: true })
    expect(wrapper.findComponent(HeaderStub).props('totalSetCount')).toBe(2)
    await second.get('[data-test="add-set"]').trigger('click')
    await second.get('[data-test="remove-set"]').trigger('click')
    await second.get('[data-test="remove-exercise"]').trigger('click')
    expect(mocks.addSet).toHaveBeenCalledWith(1)
    expect(mocks.removeSet).toHaveBeenCalledWith(1, 0)
    expect(mocks.removeExercise).toHaveBeenCalledWith(1)
  })

  it('匯入教練課表後關閉選單，三種選單取消事件都同步 visible', async () => {
    const wrapper = mountManager()
    const selector = wrapper.findComponent(CoachSelectorStub)
    const draft: WorkoutDraft = {
      relationship_id: 3,
      training_date: '2026-07-25',
      source: 'program',
      title: '腿日',
      note: null,
      sets: [],
      unavailable_exercises: [],
    }
    await wrapper.get('[data-test="open-coach-selector"]').trigger('click')
    expect(selector.props('visible')).toBe(true)
    selector.vm.$emit('select', draft)
    await nextTick()
    expect(mocks.importFromCoachDraft).toHaveBeenCalledWith(draft)
    expect(selector.props('visible')).toBe(false)

    const selectors = [
      { child: selector, buttonText: '教練課表' },
      { child: wrapper.findComponent(ExerciseSelectorStub), buttonText: '新增動作' },
      { child: wrapper.findComponent(HistorySelectorStub), buttonText: '匯入紀錄' },
    ]
    for (const { child, buttonText } of selectors) {
      const button = wrapper.findAll('button').find((node) => node.text() === buttonText)!
      await button.trigger('click')
      expect(child.props().visible).toBe(true)
      child.vm.$emit('update:visible', false)
      await nextTick()
      expect(child.props().visible).toBe(false)
    }
  })

  it('無效 payload 保留計時與表單，不送出 submit', async () => {
    const wrapper = mountManager()
    await wrapper.get('[data-test="header-submit"]').trigger('click')

    expect(mocks.preparePayload).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(mocks.stopTimer).not.toHaveBeenCalled()
    expect(mocks.stopRest).not.toHaveBeenCalled()
  })

  it('關閉後重開不延續舊組休息，新組使用預設秒數且保留上一組紀錄', async () => {
    const firstSet = createSessionSet()
    const secondSet = { ...createSessionSet(), _tempId: 2, exercise_id: 11 }
    sessionState = createSessionState([
      { _tempId: 1, exercise_id: 10, name: '深蹲', part: '腿', sets: [firstSet] },
      { _tempId: 2, exercise_id: 11, name: '硬舉', part: '背', sets: [secondSet] },
    ])
    mocks.useWorkoutSession.mockReturnValue(sessionState)
    const wrapper = mountManager()
    await wrapper.setProps({ visible: true })
    await wrapper.get('[data-test="start-rest"]').trigger('click')
    const plus = wrapper.findAll('button').find((button) => button.text() === '+30s')
    if (!plus) throw new Error('Missing rest increment button')
    await plus.trigger('click')
    expect(firstSet.rest_seconds).toBe(120)

    await wrapper.setProps({ visible: false })
    await vi.runAllTimersAsync()
    expect(wrapper.find('[role="timer"]').exists()).toBe(false)
    await wrapper.setProps({ visible: true })
    expect(wrapper.find('[role="timer"]').exists()).toBe(false)
    await wrapper.findAll('[data-test="start-rest"]')[1]!.trigger('click')
    expect(wrapper.find('[role="timer"]').exists()).toBe(true)
    expect(firstSet.rest_seconds).toBe(120)
    expect(secondSet.rest_seconds).toBe(90)
    expect(mocks.startRest).toHaveBeenLastCalledWith(90)
  })
})
