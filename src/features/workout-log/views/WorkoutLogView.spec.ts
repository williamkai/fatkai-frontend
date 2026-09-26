import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import type { ComputedRef } from 'vue'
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
  syncNow: vi.fn(),
  useWorkoutLog: vi.fn(),
}))

vi.mock('../composables/useWorkoutLog', () => ({
  useWorkoutLog: () => mocks.useWorkoutLog(),
  CUSTOM_LOG_LIST_PAGE_SIZE: 20,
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
  customListPage: ReturnType<typeof ref<number>>
  customPagedLogs: ComputedRef<WorkoutLogItem[]>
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
  const logs = ref<WorkoutLogItem[]>([createWorkoutLog()])
  return {
    anchorDate: ref(new Date(2026, 6, 25)),
    // 測試 fixture 一律遠低於 CUSTOM_LOG_LIST_PAGE_SIZE，用 computed 讓 customPagedLogs 直接鏡射
    // logs，不用在每個測試裡另外同步分頁子集，行為等同真正 composable 在單頁內的情形。
    customListPage: ref(1),
    customPagedLogs: computed(() => logs.value),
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
    logs,
    navigateDate: mocks.navigateDate,
    openEditSession: mocks.openEditSession,
    startWorkout: mocks.startWorkout,
    pendingCount: ref(0),
    isSyncing: ref(false),
    syncNow: mocks.syncNow,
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
        BasePagination: true,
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

  it('有待同步紀錄時顯示筆數並可立即同步；沒有時不顯示', async () => {
    const wrapper = mountView()
    expect(wrapper.text()).not.toContain('待同步')
    ;(state.pendingCount as ReturnType<typeof ref<number>>).value = 2
    await nextTick()
    expect(wrapper.text()).toContain('待同步 2 筆')
    await wrapper.get('[data-test="sync-now"]').trigger('click')
    expect(mocks.syncNow).toHaveBeenCalledTimes(1)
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

  it('自訂清單超過一頁筆數時才顯示分頁，卡片只渲染 customPagedLogs（L02 回歸測試）', async () => {
    const wrapper = mountView()
    state.viewMode.value = 'custom'
    await nextTick()
    expect(wrapper.find('base-pagination-stub').exists()).toBe(false)

    const manyLogs = Array.from({ length: 25 }, (_, i) =>
      createWorkoutLog({ id: 200 + i, title: `訓練 ${i}` }),
    )
    state.logs.value = manyLogs
    await nextTick()
    expect(wrapper.find('base-pagination-stub').exists()).toBe(true)

    // customPagedLogs 在這個測試檔鏡射 logs（見 createState 註解）；真正的分頁切片行為由
    // useWorkoutLog.spec.ts 覆蓋，這裡只驗證 view 依 logs.length 決定要不要顯示分頁元件。
    expect(wrapper.findAll('article[role="button"]')).toHaveLength(manyLogs.length)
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
