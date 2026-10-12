import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, ref, type PropType } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { UseAnalyticsDietReturn } from '../composables/useAnalyticsDiet'
import type { UseAnalyticsInsightsReturn } from '../composables/useAnalyticsInsights'
import type { UseAnalyticsWeightTrendReturn } from '../composables/useAnalyticsWeightTrend'
import type { UseAnalyticsWorkoutReturn } from '../composables/useAnalyticsWorkout'
import type { AnalyticsDataTab, ExerciseTrendChartModel } from '../types'
import type { MonthInRange } from '../utils/dietAnalyticsRange'
import AnalyticsView from './AnalyticsView.vue'

const mocks = vi.hoisted(() => ({
  activeModules: new Set<SystemModuleCode>(),
  useAnalyticsDiet: vi.fn(),
  useAnalyticsInsights: vi.fn(),
  useAnalyticsWeightTrend: vi.fn(),
  useAnalyticsWorkout: vi.fn(),
}))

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
    hasModule: (code: SystemModuleCode): boolean => mocks.activeModules.has(code),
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
  },
  setup(props) {
    return () => h('div', { 'data-test': 'empty-state' }, props.title)
  },
})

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

interface MountedAnalyticsView {
  wrapper: VueWrapper
  workout: UseAnalyticsWorkoutReturn
  diet: UseAnalyticsDietReturn
  insights: UseAnalyticsInsightsReturn
  weightTrend: UseAnalyticsWeightTrendReturn
}

function mountView(): MountedAnalyticsView {
  const workout = createWorkoutState()
  const diet = createDietState()
  const insights = createInsightsState()
  mocks.useAnalyticsWorkout.mockReturnValue(workout)
  mocks.useAnalyticsDiet.mockReturnValue(diet)
  mocks.useAnalyticsInsights.mockReturnValue(insights)
  const weightTrend = createWeightTrendState()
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
        BaseLoading: true,
        BasePageHeader: true,
        DietAnalyticsChart: true,
        DietAnalyticsMonthCalendar: true,
        DietAnalyticsMonthStrip: true,
        DietAnalyticsPeriodSummary: true,
        DietAnalyticsToolbar: true,
        InsightsAnalyticsToolbar: true,
        InsightsEnergyChart: true,
        InsightsEnergySummary: true,
        InsightsGoalProgressCard: true,
        InsightsMetaSummary: true,
        InsightsTdeeCalibrationCard: true,
        InsightsVerdictBanner: true,
        InsightsWeightChart: true,
        InsightsWeightSummary: true,
        WeightTrendPanel: true,
        WorkoutAnalyticsExerciseTable: true,
        WorkoutAnalyticsSummary: true,
        WorkoutAnalyticsToolbar: true,
        WorkoutAnalyticsTrendCharts: true,
      },
    },
  })
  return { wrapper, workout, diet, insights, weightTrend }
}

describe('AnalyticsView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.activeModules.clear()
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
})
