import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateWorkoutLogData, WorkoutLogItem } from '../types'
import { createWorkoutLog } from '../test/fixtures'
import WorkoutLogView from './WorkoutLogView.vue'

const mocks = vi.hoisted(() => ({
  deleteLog: vi.fn(),
  fetchWorkoutLogs: vi.fn(),
  handleDateRangeUpdate: vi.fn(),
  handleQuickCreate: vi.fn(),
  handleSessionSubmit: vi.fn(),
  navigateDate: vi.fn(),
  openEditSession: vi.fn(),
  startWorkout: vi.fn(),
  useWorkoutLog: vi.fn(),
}))

vi.mock('../composables/useWorkoutLog', () => ({
  useWorkoutLog: () => mocks.useWorkoutLog(),
}))

const ToolbarStub = defineComponent({
  name: 'WorkoutLogToolbar',
  emits: {
    navigate: (direction: number): boolean => direction === -1 || direction === 1,
    search: (): boolean => true,
    'update:dateRange': (range: object): boolean => Boolean(range),
    'update:keyword': (keyword: string): boolean => typeof keyword === 'string',
    'update:viewMode': (mode: string): boolean => mode.length > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', {
          'data-test': 'toolbar-range',
          onClick: () => emit('update:dateRange', { end: '2026-07-31', start: '2026-07-01' }),
        }),
        h('button', { 'data-test': 'toolbar-search', onClick: () => emit('search') }),
      ])
  },
})

const WeeklyStub = defineComponent({
  name: 'WorkoutLogWeekly',
  emits: {
    delete: (id: number): boolean => id > 0,
    edit: (log: object): boolean => Boolean(log),
    quickCreate: (date: string, title: string): boolean => Boolean(date && title),
  },
  setup(_, { emit }) {
    const log = createWorkoutLog()
    return () =>
      h('div', { 'data-test': 'weekly' }, [
        h('button', { 'data-test': 'weekly-edit', onClick: () => emit('edit', log) }),
        h('button', { 'data-test': 'weekly-delete', onClick: () => emit('delete', log.id) }),
        h('button', {
          'data-test': 'weekly-create',
          onClick: () => emit('quickCreate', '2026-07-25', '腿部訓練'),
        }),
      ])
  },
})

const MonthlyStub = defineComponent({
  name: 'WorkoutLogMonthly',
  emits: {
    addLog: (date: string): boolean => date.length > 0,
    delete: (id: number): boolean => id > 0,
    selectLog: (log: object): boolean => Boolean(log),
  },
  setup(_, { emit }) {
    const log = createWorkoutLog()
    return () =>
      h('div', { 'data-test': 'monthly' }, [
        h('button', { 'data-test': 'month-edit', onClick: () => emit('selectLog', log) }),
        h('button', { 'data-test': 'month-delete', onClick: () => emit('delete', log.id) }),
        h('button', {
          'data-test': 'month-create',
          onClick: () => emit('addLog', '2026-07-20'),
        }),
      ])
  },
})

const EmptyStub = defineComponent({
  name: 'BaseEmptyState',
  emits: { action: (): boolean => true },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
  },
})

const CardStub = defineComponent({
  name: 'BaseCard',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('article', { ...attrs }, slots.default?.())
  },
})

const ManagerStub = defineComponent({
  name: 'WorkoutSessionManager',
  emits: {
    submit: (payload: object): boolean => Boolean(payload),
    'update:visible': (visible: boolean): boolean => typeof visible === 'boolean',
  },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'manager-submit',
        onClick: () =>
          emit('submit', {
            sets: [{ exercise_id: 10, reps: 8 }],
            start_time: '2026-07-25T02:00:00.000Z',
          }),
      })
  },
})

interface ViewState {
  anchorDate: ReturnType<typeof ref<Date>>
  dateRange: ReturnType<typeof ref<{ end: string; start: string }>>
  editingLog: ReturnType<typeof ref<WorkoutLogItem | null>>
  isRangeIncomplete: ReturnType<typeof ref<boolean>>
  isSessionManagerOpen: ReturnType<typeof ref<boolean>>
  isSubmitting: ReturnType<typeof ref<boolean>>
  keyword: ReturnType<typeof ref<string>>
  loading: ReturnType<typeof ref<boolean>>
  logs: ReturnType<typeof ref<WorkoutLogItem[]>>
  viewMode: ReturnType<typeof ref<'week' | 'month' | 'custom'>>
}

function createState(): ViewState & Record<string, unknown> {
  return {
    anchorDate: ref(new Date(2026, 6, 25)),
    dateRange: ref({ end: '2026-07-27', start: '2026-07-21' }),
    defaultTitle: ref('日常訓練'),
    deleteLog: mocks.deleteLog,
    editingLog: ref<WorkoutLogItem | null>(null),
    fetchWorkoutLogs: mocks.fetchWorkoutLogs,
    handleDateRangeUpdate: mocks.handleDateRangeUpdate,
    handleQuickCreate: mocks.handleQuickCreate,
    handleSessionSubmit: mocks.handleSessionSubmit,
    isRangeIncomplete: ref(false),
    isSessionManagerOpen: ref(false),
    isSubmitting: ref(false),
    keyword: ref(''),
    loading: ref(false),
    logs: ref<WorkoutLogItem[]>([createWorkoutLog()]),
    navigateDate: mocks.navigateDate,
    openEditSession: mocks.openEditSession,
    startWorkout: mocks.startWorkout,
    targetDate: ref('2026-07-25'),
    viewMode: ref<'week' | 'month' | 'custom'>('week'),
  }
}

let state: ReturnType<typeof createState>

function mountView(): ReturnType<typeof mount> {
  return mount(WorkoutLogView, {
    global: {
      stubs: {
        BaseCard: CardStub,
        BaseEmptyState: EmptyStub,
        BaseLoading: true,
        BasePageHeader: true,
        ElIcon: true,
        WorkoutLogMonthly: MonthlyStub,
        WorkoutLogToolbar: ToolbarStub,
        WorkoutLogWeekly: WeeklyStub,
        WorkoutSessionManager: ManagerStub,
      },
    },
  })
}

describe('WorkoutLogView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state = createState()
    mocks.useWorkoutLog.mockReturnValue(state)
  })

  it('週檢視將 edit/delete/quick-create 委派到 page composable', async () => {
    const wrapper = mountView()
    expect(wrapper.find('[data-test="weekly"]').exists()).toBe(true)

    await wrapper.get('[data-test="weekly-edit"]').trigger('click')
    await wrapper.get('[data-test="weekly-delete"]').trigger('click')
    await wrapper.get('[data-test="weekly-create"]').trigger('click')
    expect(mocks.openEditSession).toHaveBeenCalledWith(expect.objectContaining({ id: 100 }))
    expect(mocks.deleteLog).toHaveBeenCalledWith(100)
    expect(mocks.handleQuickCreate).toHaveBeenCalledWith('2026-07-25', '腿部訓練')
  })

  it('月檢視轉送日期新增、選取與刪除', async () => {
    const wrapper = mountView()
    state.viewMode.value = 'month'
    await nextTick()

    await wrapper.get('[data-test="month-edit"]').trigger('click')
    await wrapper.get('[data-test="month-delete"]').trigger('click')
    await wrapper.get('[data-test="month-create"]').trigger('click')
    expect(mocks.openEditSession).toHaveBeenCalledWith(expect.objectContaining({ id: 100 }))
    expect(mocks.deleteLog).toHaveBeenCalledWith(100)
    expect(mocks.handleQuickCreate).toHaveBeenCalledWith('2026-07-20', '日常訓練')
  })

  it('自訂清單空狀態可開始訓練；卡片支援鍵盤且顯示未命名 fallback', async () => {
    const wrapper = mountView()
    state.viewMode.value = 'custom'
    state.logs.value = []
    await nextTick()
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    expect(mocks.startWorkout).toHaveBeenCalledTimes(1)

    state.logs.value = [createWorkoutLog({ title: null })]
    await nextTick()
    const card = wrapper.get('article[role="button"]')
    expect(wrapper.text()).toContain('未命名訓練')
    expect(card.attributes('aria-label')).toBe('編輯 未命名訓練')
    await card.trigger('keydown.enter')
    await wrapper.get('button[aria-label="刪除 未命名訓練"]').trigger('click')
    expect(mocks.openEditSession).toHaveBeenCalledWith(expect.objectContaining({ title: null }))
    expect(mocks.deleteLog).toHaveBeenCalledWith(100)
  })

  it('Toolbar、Manager、範圍警告與 FAB 都使用同一 page state', async () => {
    const wrapper = mountView()
    state.isRangeIncomplete.value = true
    await nextTick()
    expect(wrapper.text()).toContain('僅顯示部分紀錄')

    await wrapper.get('[data-test="toolbar-range"]').trigger('click')
    await wrapper.get('[data-test="toolbar-search"]').trigger('click')
    await wrapper.get('[data-test="manager-submit"]').trigger('click')
    await wrapper.get('button[aria-label="開始新的訓練"]').trigger('click')

    expect(mocks.handleDateRangeUpdate).toHaveBeenCalledWith({
      end: '2026-07-31',
      start: '2026-07-01',
    })
    expect(mocks.fetchWorkoutLogs).toHaveBeenCalledTimes(1)
    expect(mocks.handleSessionSubmit).toHaveBeenCalledWith(
      expect.objectContaining<CreateWorkoutLogData>({
        start_time: '2026-07-25T02:00:00.000Z',
      }),
    )
    expect(mocks.startWorkout).toHaveBeenCalledTimes(1)
  })
})
