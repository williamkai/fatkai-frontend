import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref, type Component, type PropType } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { UseAnalyticsDietReturn } from '../composables/useAnalyticsDiet'
import type { UseAnalyticsInsightsReturn } from '../composables/useAnalyticsInsights'
import type { UseAnalyticsWeightTrendReturn } from '../composables/useAnalyticsWeightTrend'
import type { UseAnalyticsWorkoutReturn } from '../composables/useAnalyticsWorkout'
import type {
  AnalyticsDataTab,
  ExerciseTrendChartModel,
  SummaryPivotExercise,
  WeightTrendResponse,
} from '../types'
import {
  createDietAnalyticsResponse,
  createEnergyBalanceInsightsResponse,
  createWorkoutDashboard,
  createWorkoutMetadata,
} from '../test/fixtures'
import type { MonthInRange } from '../utils/dietAnalyticsRange'
import AnalyticsView from './AnalyticsView.vue'

const mocks = vi.hoisted(() => ({
  activeModules: new Set<SystemModuleCode>(),
  useAnalyticsDiet: vi.fn(),
  useAnalyticsInsights: vi.fn(),
  useAnalyticsWeightTrend: vi.fn(),
  useAnalyticsWorkout: vi.fn(),
}))

const activeModules = reactive(mocks.activeModules)
const wrappers: VueWrapper[] = []

vi.mock('../composables/useAnalyticsDiet', () => ({
  useAnalyticsDiet: mocks.useAnalyticsDiet,
}))

vi.mock('../composables/useAnalyticsInsights', () => ({
  useAnalyticsInsights: mocks.useAnalyticsInsights,
}))

vi.mock('../composables/useAnalyticsWeightTrend', () => ({
  useAnalyticsWeightTrend: mocks.useAnalyticsWeightTrend,
}))

vi.mock('../composables/useAnalyticsWorkout', () => ({
  useAnalyticsWorkout: mocks.useAnalyticsWorkout,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    hasModule: (code: SystemModuleCode): boolean => activeModules.has(code),
  }),
}))

interface AnalyticsTabButton {
  key: AnalyticsDataTab
  label: string
  enabled: boolean
}

const AnalyticsModuleTabsStub = defineComponent({
  name: 'AnalyticsModuleTabs',
  props: {
    modelValue: {
      type: String as PropType<AnalyticsDataTab>,
      required: true,
    },
    tabs: {
      type: Array as PropType<AnalyticsTabButton[]>,
      required: true,
    },
  },
  emits: {
    'update:modelValue': (value: AnalyticsDataTab): boolean => Boolean(value),
  },
  setup(props, { emit }) {
    return () =>
      h(
        'div',
        props.tabs.map((tab) =>
          h(
            'button',
            {
              'data-test': `tab-${tab.key}`,
              disabled: !tab.enabled,
              onClick: () => {
                if (tab.enabled) emit('update:modelValue', tab.key)
              },
            },
            tab.label,
          ),
        ),
      )
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  props: {
    title: {
      type: String,
      required: true,
    },
    actionLabel: String,
  },
  emits: ['action'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-test': 'empty-state' }, [
        props.title,
        props.actionLabel
          ? h('button', { onClick: () => emit('action') }, props.actionLabel)
          : null,
      ])
  },
})

function createAnalyticsStub(name: string, props: string[], emits: string[] = []): Component {
  return defineComponent({
    name,
    props,
    emits,
    setup() {
      return () => h('div')
    },
  })
}

function createWorkoutState(): UseAnalyticsWorkoutReturn {
  return {
    filters: ref({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      sessionTitles: [],
      exerciseParts: [],
      exerciseIds: [],
    }),
    metadata: ref(null),
    dashboard: ref(null),
    summary: computed(() => ({ totalParts: 0, totalExercises: 0, totalRecords: 0 })),
    tableRows: computed(() => []),
    exerciseTrendGroups: computed(() => []),
    exerciseTrendCharts: computed(() => []),
    summaryPartGroups: computed(() => []),
    minWeightThresholds: ref({}),
    hasError: computed(() => false),
    isLoading: computed(() => false),
    hasDashboardData: computed(() => false),
    selectedSummaryKey: ref(''),
    detailViewMode: ref('table'),
    trendMetricMode: ref('both'),
    activeSummaryExerciseItem: computed(() => null),
    activeSummaryTrendChart: computed<ExerciseTrendChartModel | null>(() => null),
    trendYAxisTitle: computed(() => '重量 / 容量'),
    updateFilters: vi.fn(),
    updateMinWeightThreshold: vi.fn(),
    applyMinWeightThresholds: vi.fn(),
    resetFilters: vi.fn(async (): Promise<void> => undefined),
    applyFilters: vi.fn(async (): Promise<void> => undefined),
    fetchMetadata: vi.fn(async (): Promise<void> => undefined),
    fetchDashboard: vi.fn(async (): Promise<void> => undefined),
  }
}

function createDietState(): UseAnalyticsDietReturn {
  return {
    filters: ref({ startDate: '2026-07-01', endDate: '2026-07-31' }),
    data: ref(null),
    chartMode: ref('calories'),
    selectedMonth: ref<{ year: number; month: number } | null>(null),
    appliedQuery: ref<{ startDate: string; endDate: string } | null>(null),
    monthsInRange: computed<MonthInRange[]>(() => []),
    querySpansMultipleYears: computed(() => false),
    hasPendingFilterChange: computed(() => false),
    isLoading: ref(false),
    hasData: computed(() => false),
    hasFetched: ref(false),
    monthBucketMap: computed(() => new Map()),
    dailyForSelectedMonth: computed(() => []),
    fetchData: vi.fn(async (): Promise<void> => undefined),
    updateFilters: vi.fn(),
    resetFilters: vi.fn(async (): Promise<void> => undefined),
    selectMonth: vi.fn(),
    clearMonth: vi.fn(),
  }
}

function createInsightsState(): UseAnalyticsInsightsReturn {
  return {
    filters: ref({ startDate: '2026-07-01', endDate: '2026-07-31' }),
    data: ref(null),
    appliedQuery: ref<{ startDate: string; endDate: string } | null>(null),
    isLoading: ref(false),
    hasPendingFilterChange: computed(() => false),
    hasData: computed(() => false),
    hasFetched: ref(false),
    dietGapRanges: computed(() => []),
    verdictMessage: computed(() => ''),
    canShowEnergyChart: computed(() => false),
    canShowWeightChart: computed(() => false),
    fetchData: vi.fn(async (): Promise<void> => undefined),
    updateFilters: vi.fn(),
    resetFilters: vi.fn(async (): Promise<void> => undefined),
  }
}

function createWeightTrendState(): UseAnalyticsWeightTrendReturn {
  return {
    filters: ref({ startDate: '2026-07-01', endDate: '2026-07-31' }),
    data: ref(null),
    isLoading: ref(false),
    hasFetched: ref(false),
    hasPendingFilterChange: computed(() => false),
    hasData: computed(() => false),
    fetchData: vi.fn(async (): Promise<void> => undefined),
    updateFilters: vi.fn(),
    applyPresetDays: vi.fn(async (): Promise<void> => undefined),
    resetFilters: vi.fn(async (): Promise<void> => undefined),
  }
}

function createWeightTrendResponse(): WeightTrendResponse {
  return {
    daily: [],
    weekly: [],
    goal: null,
    current: {
      trend_weight: null,
      avg_7d: null,
      rate_14d_kg_per_week: null,
      rate_28d_kg_per_week: null,
      rate_pct_per_week: null,
      rate_class: null,
      is_plateau: false,
    },
  }
}

interface MountedAnalyticsView {
  wrapper: VueWrapper
  workout: UseAnalyticsWorkoutReturn
  diet: UseAnalyticsDietReturn
  insights: UseAnalyticsInsightsReturn
  weightTrend: UseAnalyticsWeightTrendReturn
}

function mountView(
  states: Partial<Omit<MountedAnalyticsView, 'wrapper'>> = {},
): MountedAnalyticsView {
  const workout = states.workout ?? createWorkoutState()
  const diet = states.diet ?? createDietState()
  const insights = states.insights ?? createInsightsState()
  mocks.useAnalyticsWorkout.mockReturnValue(workout)
  mocks.useAnalyticsDiet.mockReturnValue(diet)
  mocks.useAnalyticsInsights.mockReturnValue(insights)
  const weightTrend = states.weightTrend ?? createWeightTrendState()
  mocks.useAnalyticsWeightTrend.mockReturnValue(weightTrend)

  const wrapper = mount(AnalyticsView, {
    global: {
      stubs: {
        AnalyticsModuleTabs: AnalyticsModuleTabsStub,
        BaseCard: defineComponent({
          setup(_, { slots }) {
            return () => h('section', slots.default?.())
          },
        }),
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: createAnalyticsStub('BaseLoading', ['active', 'text']),
        BasePageHeader: true,
        DietAnalyticsChart: createAnalyticsStub(
          'DietAnalyticsChart',
          ['byMonth', 'daily', 'selectedMonth', 'monthsInRange', 'monthChartMode', 'chartMode'],
          ['update:monthChartMode', 'update:chartMode'],
        ),
        DietAnalyticsMonthCalendar: createAnalyticsStub('DietAnalyticsMonthCalendar', [
          'year',
          'month',
          'daily',
        ]),
        DietAnalyticsMonthStrip: createAnalyticsStub(
          'DietAnalyticsMonthStrip',
          ['byMonth', 'selectedMonth', 'monthsInRange', 'spansMultipleYears'],
          ['select', 'clear'],
        ),
        DietAnalyticsPeriodSummary: createAnalyticsStub('DietAnalyticsPeriodSummary', [
          'meta',
          'stats',
          'monthBucket',
          'selectedMonth',
        ]),
        DietAnalyticsToolbar: createAnalyticsStub(
          'DietAnalyticsToolbar',
          ['startDate', 'endDate', 'loading'],
          ['update:startDate', 'update:endDate', 'search', 'reset'],
        ),
        InsightsAnalyticsToolbar: createAnalyticsStub(
          'InsightsAnalyticsToolbar',
          ['startDate', 'endDate', 'loading'],
          ['update:startDate', 'update:endDate', 'search', 'reset'],
        ),
        InsightsEnergyChart: createAnalyticsStub('InsightsEnergyChart', [
          'daily',
          'dietGapRanges',
          'tdeeConfidence',
          'goalProgress',
          'canShow',
        ]),
        InsightsEnergySummary: createAnalyticsStub('InsightsEnergySummary', [
          'energy',
          'locfBmrKcal',
        ]),
        InsightsGoalProgressCard: createAnalyticsStub('InsightsGoalProgressCard', ['goalProgress']),
        InsightsMetaSummary: createAnalyticsStub('InsightsMetaSummary', ['meta']),
        InsightsTdeeCalibrationCard: createAnalyticsStub('InsightsTdeeCalibrationCard', [
          'calibration',
        ]),
        InsightsVerdictBanner: createAnalyticsStub('InsightsVerdictBanner', ['status', 'message']),
        InsightsWeightChart: createAnalyticsStub('InsightsWeightChart', ['daily', 'goalProgress']),
        InsightsWeightSummary: createAnalyticsStub('InsightsWeightSummary', [
          'weight',
          'effectiveEndDate',
          'estimatedChangeKg',
        ]),
        WeightTrendPanel: createAnalyticsStub(
          'WeightTrendPanel',
          [
            'startDate',
            'endDate',
            'data',
            'isLoading',
            'hasPendingFilterChange',
            'hasData',
            'hasFetched',
          ],
          ['update:startDate', 'update:endDate', 'preset', 'search', 'reset'],
        ),
        WorkoutAnalyticsExerciseTable: createAnalyticsStub('WorkoutAnalyticsExerciseTable', [
          'exercise',
        ]),
        WorkoutAnalyticsSummary: createAnalyticsStub(
          'WorkoutAnalyticsSummary',
          ['selectedSummaryKey', 'summary', 'hasDashboardData', 'summaryPartGroups'],
          ['update:selectedSummaryKey'],
        ),
        WorkoutAnalyticsToolbar: createAnalyticsStub(
          'WorkoutAnalyticsToolbar',
          [
            'startDate',
            'endDate',
            'sessionTitles',
            'exerciseParts',
            'exerciseIds',
            'sessionTitleOptions',
            'exercisePartOptions',
            'exerciseOptions',
            'minWeightThresholds',
            'loading',
          ],
          [
            'update:startDate',
            'update:endDate',
            'update:sessionTitles',
            'update:exerciseParts',
            'update:exerciseIds',
            'update:minWeightThresholds',
            'search',
            'reset',
          ],
        ),
        WorkoutAnalyticsTrendCharts: createAnalyticsStub(
          'WorkoutAnalyticsTrendCharts',
          ['modelValue', 'chart', 'yAxisTitle'],
          ['update:modelValue'],
        ),
      },
    },
  })
  wrappers.push(wrapper)
  return { wrapper, workout, diet, insights, weightTrend }
}

describe('AnalyticsView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    activeModules.clear()
  })

  afterEach(() => {
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  })

  it('沒有 Workout、只有 Diet 時自動切到第一個可用 tab 並立即首次載入', async () => {
    mocks.activeModules.add(SystemModuleCode.DIET_LOG)

    const { wrapper, diet } = mountView()
    await flushPromises()

    expect(wrapper.findComponent(AnalyticsModuleTabsStub).props('modelValue')).toBe('diet')
    expect(diet.fetchData).toHaveBeenCalledTimes(1)
  })

  it('所有 Module 可用時維持 Workout；失敗的 Diet 再切回會重試', async () => {
    mocks.activeModules.add(SystemModuleCode.WORKOUT_LOG)
    mocks.activeModules.add(SystemModuleCode.DIET_LOG)
    mocks.activeModules.add(SystemModuleCode.BODY_METRIC)
    const { wrapper, diet, insights } = mountView()
    await flushPromises()

    expect(wrapper.findComponent(AnalyticsModuleTabsStub).props('modelValue')).toBe('workout')
    expect(diet.fetchData).not.toHaveBeenCalled()
    expect(insights.fetchData).not.toHaveBeenCalled()

    await wrapper.get('[data-test="tab-diet"]').trigger('click')
    await flushPromises()
    expect(diet.fetchData).toHaveBeenCalledTimes(1)

    diet.hasFetched.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('飲食分析載入失敗')
    await wrapper.get('[data-test="tab-workout"]').trigger('click')
    await wrapper.get('[data-test="tab-diet"]').trigger('click')
    await wrapper.get('[data-test="tab-insights"]').trigger('click')
    await flushPromises()

    expect(diet.fetchData).toHaveBeenCalledTimes(2)
    expect(insights.fetchData).toHaveBeenCalledTimes(1)
  })

  it('綜合分析必須同時有 BODY_METRIC 與 DIET_LOG，disabled tab 不可切換', async () => {
    mocks.activeModules.add(SystemModuleCode.DIET_LOG)
    const { wrapper, insights } = mountView()
    await flushPromises()

    expect(wrapper.get('[data-test="tab-insights"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="tab-insights"]').trigger('click')
    expect(wrapper.findComponent(AnalyticsModuleTabsStub).props('modelValue')).toBe('diet')
    expect(insights.fetchData).not.toHaveBeenCalled()
  })

  it('完全沒有分析 Module 時顯示 Workout 鎖定狀態且不載入資料', async () => {
    const { wrapper, workout, diet, insights } = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('尚未開通健身分析')
    expect(workout.fetchDashboard).not.toHaveBeenCalled()
    expect(diet.fetchData).not.toHaveBeenCalled()
    expect(insights.fetchData).not.toHaveBeenCalled()
  })

  it('體重趨勢只需要 BODY_METRIC：只有該模組時自動切過去並首次載入，之後不重複載入', async () => {
    mocks.activeModules.add(SystemModuleCode.BODY_METRIC)

    const { wrapper, weightTrend } = mountView()
    await flushPromises()

    expect(wrapper.findComponent(AnalyticsModuleTabsStub).props('modelValue')).toBe('weightTrend')
    expect(wrapper.get('[data-test="tab-insights"]').attributes('disabled')).toBeDefined()
    expect(weightTrend.fetchData).toHaveBeenCalledTimes(1)
  })

  it('沒有 BODY_METRIC 時體重趨勢 tab 停用且不載入', async () => {
    mocks.activeModules.add(SystemModuleCode.DIET_LOG)
    const { wrapper, weightTrend } = mountView()
    await flushPromises()

    expect(wrapper.get('[data-test="tab-weightTrend"]').attributes('disabled')).toBeDefined()
    expect(weightTrend.fetchData).not.toHaveBeenCalled()
  })

  it('已成功載入的四個分頁切換時保留快取，只有健身錯誤時重新查詢', async () => {
    Object.values(SystemModuleCode).forEach((code) => activeModules.add(code))
    const workout = createWorkoutState()
    const failed = ref(false)
    workout.hasError = computed(() => failed.value)
    const diet = createDietState()
    diet.hasFetched.value = true
    diet.data.value = createDietAnalyticsResponse()
    const insights = createInsightsState()
    insights.hasFetched.value = true
    insights.data.value = createEnergyBalanceInsightsResponse()
    const weightTrend = createWeightTrendState()
    weightTrend.hasFetched.value = true
    weightTrend.data.value = createWeightTrendResponse()
    const { wrapper } = mountView({ workout, diet, insights, weightTrend })

    for (const tab of ['diet', 'insights', 'weightTrend', 'workout', 'diet', 'weightTrend']) {
      await wrapper.get(`[data-test="tab-${tab}"]`).trigger('click')
    }
    expect(diet.fetchData).not.toHaveBeenCalled()
    expect(insights.fetchData).not.toHaveBeenCalled()
    expect(weightTrend.fetchData).not.toHaveBeenCalled()
    expect(workout.applyFilters).not.toHaveBeenCalled()

    failed.value = true
    await wrapper.get('[data-test="tab-workout"]').trigger('click')
    expect(workout.applyFilters).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('健身分析載入失敗')
    await wrapper.get('[data-test="empty-state"] button').trigger('click')
    expect(workout.applyFilters).toHaveBeenCalledTimes(2)
  })

  it('權限撤銷時依序退回仍可用的分頁並停用失去權限的入口', async () => {
    activeModules.add(SystemModuleCode.WORKOUT_LOG)
    activeModules.add(SystemModuleCode.DIET_LOG)
    activeModules.add(SystemModuleCode.BODY_METRIC)
    const { wrapper, diet, insights, weightTrend } = mountView()
    await wrapper.get('[data-test="tab-insights"]').trigger('click')
    expect(insights.fetchData).toHaveBeenCalledTimes(1)

    activeModules.delete(SystemModuleCode.DIET_LOG)
    await flushPromises()
    expect(wrapper.findComponent(AnalyticsModuleTabsStub).props('modelValue')).toBe('workout')
    expect(wrapper.get('[data-test="tab-insights"]').attributes('disabled')).toBeDefined()
    expect(diet.fetchData).not.toHaveBeenCalled()

    activeModules.delete(SystemModuleCode.WORKOUT_LOG)
    await flushPromises()
    expect(wrapper.findComponent(AnalyticsModuleTabsStub).props('modelValue')).toBe('weightTrend')
    expect(weightTrend.fetchData).toHaveBeenCalledTimes(1)

    activeModules.delete(SystemModuleCode.BODY_METRIC)
    await flushPromises()
    expect(wrapper.text()).toContain('尚未開通體重趨勢')
    expect(wrapper.findComponent({ name: 'WeightTrendPanel' }).exists()).toBe(false)
  })

  it.each([
    { tab: 'diet', title: '尚未開通飲食分析' },
    { tab: 'insights', title: '尚未開通綜合分析' },
  ])('撤銷最後的權限時 $tab 以鎖定畫面取代資料', async ({ tab, title }) => {
    activeModules.add(SystemModuleCode.DIET_LOG)
    activeModules.add(SystemModuleCode.BODY_METRIC)
    const { wrapper } = mountView()
    await wrapper.get(`[data-test="tab-${tab}"]`).trigger('click')
    activeModules.clear()
    await flushPromises()

    expect(wrapper.text()).toContain(title)
    expect(
      wrapper
        .findComponent({
          name: tab === 'diet' ? 'DietAnalyticsToolbar' : 'InsightsAnalyticsToolbar',
        })
        .exists(),
    ).toBe(false)
  })

  it('健身篩選與摘要選取同步，切換表格及趨勢圖保留選取與指標', async () => {
    activeModules.add(SystemModuleCode.WORKOUT_LOG)
    const workout = createWorkoutState()
    const record = createWorkoutDashboard().parts_progress[0]!.exercises[0]!.daily_records[0]!
    const exercise: SummaryPivotExercise = {
      exerciseId: 7,
      exerciseName: '臥推',
      dates: [record.record_date],
      rows: [{ metricLabel: '最大重量', values: [80] }],
      dailyRecords: [record],
    }
    const chart: ExerciseTrendChartModel = {
      partName: '胸',
      exerciseId: 7,
      exerciseName: '臥推',
      categories: [record.record_date],
      series: [{ name: '最大重量 (kg)', data: [80] }],
    }
    workout.metadata.value = createWorkoutMetadata()
    workout.hasDashboardData = computed(() => true)
    workout.activeSummaryExerciseItem = computed(() => ({
      key: '胸::7',
      label: '胸｜臥推',
      partName: '胸',
      exercise,
    }))
    workout.activeSummaryTrendChart = computed(() => chart)
    const { wrapper } = mountView({ workout })
    const toolbar = wrapper.findComponent({ name: 'WorkoutAnalyticsToolbar' })
    expect(toolbar.props()).toMatchObject({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      sessionTitleOptions: ['Push Day'],
      exercisePartOptions: ['胸'],
      exerciseOptions: createWorkoutMetadata().exercises,
      loading: false,
    })
    const updates = [
      { event: 'startDate', value: '2026-07-02' },
      { event: 'endDate', value: '2026-07-30' },
      { event: 'sessionTitles', value: ['Push Day'] },
      { event: 'exerciseParts', value: ['胸'] },
      { event: 'exerciseIds', value: [7] },
    ]
    for (const { event, value } of updates) {
      toolbar.vm.$emit(`update:${event}`, value)
      expect(workout.updateFilters).toHaveBeenLastCalledWith({ [event]: value })
    }
    toolbar.vm.$emit('update:minWeightThresholds', { 7: 60 })
    toolbar.vm.$emit('search')
    toolbar.vm.$emit('reset')
    expect(workout.applyMinWeightThresholds).toHaveBeenCalledWith({ 7: 60 })
    expect(workout.applyFilters).toHaveBeenCalledTimes(1)
    expect(workout.resetFilters).toHaveBeenCalledTimes(1)
    const summary = wrapper.findComponent({ name: 'WorkoutAnalyticsSummary' })
    summary.vm.$emit('update:selectedSummaryKey', '胸::7')
    await wrapper.vm.$nextTick()
    expect(workout.selectedSummaryKey.value).toBe('胸::7')
    expect(wrapper.text()).toContain('胸｜臥推')
    expect(
      wrapper.findComponent({ name: 'WorkoutAnalyticsExerciseTable' }).props('exercise'),
    ).toEqual(exercise)

    const chartButton = wrapper.findAll('button').find((button) => button.text() === '趨勢圖')!
    await chartButton.trigger('click')
    expect(chartButton.attributes('aria-pressed')).toBe('true')
    expect(wrapper.findComponent({ name: 'WorkoutAnalyticsExerciseTable' }).exists()).toBe(false)
    const trends = wrapper.findComponent({ name: 'WorkoutAnalyticsTrendCharts' })
    expect(trends.props()).toMatchObject({ chart, yAxisTitle: '重量 / 容量', modelValue: 'both' })
    trends.vm.$emit('update:modelValue', 'weight')
    await wrapper.vm.$nextTick()
    expect(workout.trendMetricMode.value).toBe('weight')
    const tableButton = wrapper.findAll('button').find((button) => button.text() === '表格')!
    await tableButton.trigger('click')
    expect(tableButton.attributes('aria-pressed')).toBe('true')
    expect(wrapper.findComponent({ name: 'WorkoutAnalyticsExerciseTable' }).exists()).toBe(true)
  })

  it('健身載入中隱藏摘要與空結果，缺 metadata 時篩選選項為空', () => {
    activeModules.add(SystemModuleCode.WORKOUT_LOG)
    const workout = createWorkoutState()
    workout.isLoading = computed(() => true)
    const { wrapper } = mountView({ workout })

    expect(wrapper.findComponent({ name: 'BaseLoading' }).props('active')).toBe(true)
    expect(wrapper.findComponent({ name: 'WorkoutAnalyticsToolbar' }).props()).toMatchObject({
      loading: true,
      sessionTitleOptions: [],
      exercisePartOptions: [],
      exerciseOptions: [],
    })
    expect(wrapper.findComponent({ name: 'WorkoutAnalyticsSummary' }).exists()).toBe(false)
    expect(wrapper.text()).not.toContain('目前沒有符合條件的分析資料')
  })

  it('飲食資料連接月份摘要、日曆與圖表，日期與圖表模式互動同步', async () => {
    activeModules.add(SystemModuleCode.DIET_LOG)
    const diet = createDietState()
    const data = createDietAnalyticsResponse()
    diet.data.value = data
    diet.hasFetched.value = true
    diet.hasData = computed(() => true)
    diet.hasPendingFilterChange = computed(() => true)
    diet.dailyForSelectedMonth = computed(() => data.daily)
    const { wrapper } = mountView({ diet })
    const toolbar = wrapper.findComponent({ name: 'DietAnalyticsToolbar' })
    toolbar.vm.$emit('update:startDate', '2026-07-02')
    toolbar.vm.$emit('update:endDate', '2026-07-30')
    toolbar.vm.$emit('search')
    toolbar.vm.$emit('reset')
    expect(diet.updateFilters).toHaveBeenNthCalledWith(1, { startDate: '2026-07-02' })
    expect(diet.updateFilters).toHaveBeenNthCalledWith(2, { endDate: '2026-07-30' })
    expect(diet.fetchData).toHaveBeenCalledTimes(1)
    expect(diet.resetFilters).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('日期已變更，請按「套用篩選」更新分析')
    const summary = wrapper.findComponent({ name: 'DietAnalyticsPeriodSummary' })
    expect(summary.props()).toMatchObject({ meta: data.meta, stats: data.stats, monthBucket: null })
    expect(wrapper.findComponent({ name: 'DietAnalyticsMonthCalendar' }).exists()).toBe(false)
    const strip = wrapper.findComponent({ name: 'DietAnalyticsMonthStrip' })
    expect(strip.props('byMonth')).toEqual(data.by_month)
    strip.vm.$emit('select', { year: 2026, month: 7 })
    expect(diet.selectMonth).toHaveBeenCalledWith({ year: 2026, month: 7 })
    diet.selectedMonth.value = { year: 2026, month: 7 }
    await wrapper.vm.$nextTick()
    expect(summary.props('monthBucket')).toEqual(data.by_month[0])
    expect(wrapper.findComponent({ name: 'DietAnalyticsMonthCalendar' }).props()).toEqual({
      year: 2026,
      month: 7,
      daily: data.daily,
    })

    const chart = wrapper.findComponent({ name: 'DietAnalyticsChart' })
    chart.vm.$emit('update:monthChartMode', 'macros')
    chart.vm.$emit('update:chartMode', 'macros')
    await wrapper.vm.$nextTick()
    expect(chart.props('monthChartMode')).toBe('macros')
    expect(diet.chartMode.value).toBe('macros')
    diet.selectedMonth.value = { year: 2026, month: 8 }
    await wrapper.vm.$nextTick()
    expect(summary.props('monthBucket')).toBeNull()
    strip.vm.$emit('clear')
    expect(diet.clearMonth).toHaveBeenCalledTimes(1)

    diet.isLoading.value = true
    await wrapper.vm.$nextTick()
    expect(toolbar.props('loading')).toBe(true)
    expect(wrapper.findComponent({ name: 'DietAnalyticsPeriodSummary' }).exists()).toBe(false)
  })

  it('飲食失敗可從畫面重試，未有紀錄時顯示空結果', async () => {
    activeModules.add(SystemModuleCode.DIET_LOG)
    const { wrapper, diet } = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('目前沒有符合條件的飲食紀錄')
    diet.hasFetched.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('飲食分析載入失敗')
    await wrapper.get('[data-test="empty-state"] button').trigger('click')
    expect(diet.fetchData).toHaveBeenCalledTimes(2)
  })

  it('綜合分析成功後顯示所有摘要與圖表，日期篩選事件委派給 composable', async () => {
    activeModules.add(SystemModuleCode.DIET_LOG)
    activeModules.add(SystemModuleCode.BODY_METRIC)
    const insights = createInsightsState()
    const data = createEnergyBalanceInsightsResponse()
    insights.data.value = data
    insights.hasFetched.value = true
    insights.hasData = computed(() => true)
    insights.hasPendingFilterChange = computed(() => true)
    insights.canShowEnergyChart = computed(() => true)
    insights.canShowWeightChart = computed(() => true)
    insights.verdictMessage = computed(() => '目前方向正確')
    const { wrapper } = mountView({ insights })
    await wrapper.get('[data-test="tab-insights"]').trigger('click')
    expect(insights.fetchData).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('日期已變更，請按「套用篩選」更新分析')
    expect(wrapper.findComponent({ name: 'InsightsVerdictBanner' }).props()).toEqual({
      status: 'on_track',
      message: '目前方向正確',
    })
    expect(wrapper.findComponent({ name: 'InsightsMetaSummary' }).props('meta')).toEqual(data.meta)
    expect(wrapper.findComponent({ name: 'InsightsEnergySummary' }).props()).toEqual({
      energy: data.energy,
      locfBmrKcal: 1650,
    })
    expect(wrapper.findComponent({ name: 'InsightsWeightSummary' }).props()).toEqual({
      weight: data.weight,
      effectiveEndDate: data.meta.effective_end_date,
      estimatedChangeKg: -1.61,
    })
    expect(wrapper.findComponent({ name: 'InsightsEnergyChart' }).props()).toMatchObject({
      daily: data.daily,
      dietGapRanges: [],
      tdeeConfidence: 'high',
      goalProgress: data.goal_progress,
      canShow: true,
    })
    expect(wrapper.findComponent({ name: 'InsightsWeightChart' }).props('daily')).toEqual(
      data.daily,
    )
    expect(
      wrapper.findComponent({ name: 'InsightsGoalProgressCard' }).props('goalProgress'),
    ).toEqual(data.goal_progress)
    expect(
      wrapper.findComponent({ name: 'InsightsTdeeCalibrationCard' }).props('calibration'),
    ).toEqual(data.tdee_calibration)
    expect(wrapper.text()).not.toContain('資料尚不足以完整分析')

    const toolbar = wrapper.findComponent({ name: 'InsightsAnalyticsToolbar' })
    toolbar.vm.$emit('update:startDate', '2026-07-02')
    toolbar.vm.$emit('update:endDate', '2026-07-30')
    toolbar.vm.$emit('search')
    toolbar.vm.$emit('reset')
    expect(insights.updateFilters).toHaveBeenNthCalledWith(1, { startDate: '2026-07-02' })
    expect(insights.updateFilters).toHaveBeenNthCalledWith(2, { endDate: '2026-07-30' })
    expect(insights.fetchData).toHaveBeenCalledTimes(1)
    expect(insights.resetFilters).toHaveBeenCalledTimes(1)
    insights.isLoading.value = true
    await wrapper.vm.$nextTick()
    expect(toolbar.props('loading')).toBe(true)
    expect(wrapper.findComponent({ name: 'InsightsVerdictBanner' }).exists()).toBe(false)
  })

  it('綜合分析缺少可選資料時使用 recorded 推估與 null fallback，隱藏不可用卡片', async () => {
    activeModules.add(SystemModuleCode.DIET_LOG)
    activeModules.add(SystemModuleCode.BODY_METRIC)
    const insights = createInsightsState()
    const base = createEnergyBalanceInsightsResponse()
    insights.data.value = createEnergyBalanceInsightsResponse({
      reference: { recorded: base.reference!.recorded, adjusted: null },
      goal_progress: null,
      tdee_calibration: null,
    })
    insights.hasData = computed(() => true)
    const { wrapper } = mountView({ insights })
    await wrapper.get('[data-test="tab-insights"]').trigger('click')

    expect(
      wrapper.findComponent({ name: 'InsightsWeightSummary' }).props('estimatedChangeKg'),
    ).toBe(-0.05)
    expect(wrapper.findComponent({ name: 'InsightsEnergySummary' }).props('locfBmrKcal')).toBeNull()
    expect(wrapper.findComponent({ name: 'InsightsEnergyChart' }).props()).toMatchObject({
      tdeeConfidence: null,
      canShow: false,
    })
    for (const name of [
      'InsightsGoalProgressCard',
      'InsightsTdeeCalibrationCard',
      'InsightsWeightChart',
    ]) {
      expect(wrapper.findComponent({ name }).exists()).toBe(false)
    }
    insights.data.value = createEnergyBalanceInsightsResponse({ reference: null, energy: null })
    await wrapper.vm.$nextTick()
    expect(
      wrapper.findComponent({ name: 'InsightsWeightSummary' }).props('estimatedChangeKg'),
    ).toBeNull()
    expect(wrapper.findComponent({ name: 'InsightsEnergySummary' }).exists()).toBe(false)

    insights.data.value = createEnergyBalanceInsightsResponse({ weight: null })
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'InsightsWeightSummary' }).exists()).toBe(false)
  })

  it('綜合分析失敗會重試，資料不足只顯示總評與說明', async () => {
    activeModules.add(SystemModuleCode.DIET_LOG)
    activeModules.add(SystemModuleCode.BODY_METRIC)
    const { wrapper, insights } = mountView()
    await wrapper.get('[data-test="tab-insights"]').trigger('click')
    insights.hasFetched.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('綜合分析載入失敗')
    await wrapper.get('[data-test="empty-state"] button').trigger('click')
    expect(insights.fetchData).toHaveBeenCalledTimes(2)
    await wrapper.get('[data-test="tab-diet"]').trigger('click')
    await wrapper.get('[data-test="tab-insights"]').trigger('click')
    expect(insights.fetchData).toHaveBeenCalledTimes(3)

    insights.data.value = createEnergyBalanceInsightsResponse({
      energy: null,
      weight: null,
      verdict: { ...createEnergyBalanceInsightsResponse().verdict, status: 'insufficient_data' },
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('資料尚不足以完整分析')
    expect(wrapper.findComponent({ name: 'InsightsMetaSummary' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'InsightsEnergyChart' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'InsightsWeightSummary' }).exists()).toBe(false)
  })

  it('體重趨勢首次進入才載入、返回沿用結果，日期與 preset 由面板傳出', async () => {
    activeModules.add(SystemModuleCode.WORKOUT_LOG)
    activeModules.add(SystemModuleCode.BODY_METRIC)
    const { wrapper, weightTrend } = mountView()
    expect(weightTrend.fetchData).not.toHaveBeenCalled()
    await wrapper.get('[data-test="tab-weightTrend"]').trigger('click')
    expect(weightTrend.fetchData).toHaveBeenCalledTimes(1)
    weightTrend.hasFetched.value = true
    weightTrend.data.value = createWeightTrendResponse()
    await wrapper.get('[data-test="tab-workout"]').trigger('click')
    await wrapper.get('[data-test="tab-weightTrend"]').trigger('click')
    expect(weightTrend.fetchData).toHaveBeenCalledTimes(1)

    const panel = wrapper.findComponent({ name: 'WeightTrendPanel' })
    expect(panel.props()).toEqual({
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      data: createWeightTrendResponse(),
      isLoading: false,
      hasPendingFilterChange: false,
      hasData: false,
      hasFetched: true,
    })
    panel.vm.$emit('update:startDate', '2026-07-02')
    panel.vm.$emit('update:endDate', '2026-07-30')
    panel.vm.$emit('preset', 28)
    panel.vm.$emit('search')
    panel.vm.$emit('reset')
    expect(weightTrend.updateFilters).toHaveBeenNthCalledWith(1, { startDate: '2026-07-02' })
    expect(weightTrend.updateFilters).toHaveBeenNthCalledWith(2, { endDate: '2026-07-30' })
    expect(weightTrend.applyPresetDays).toHaveBeenCalledWith(28)
    expect(weightTrend.fetchData).toHaveBeenCalledTimes(2)
    expect(weightTrend.resetFilters).toHaveBeenCalledTimes(1)
  })
})
