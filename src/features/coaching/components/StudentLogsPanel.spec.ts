import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils'
import { computed, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseTraineeWorkoutLogsReturn } from '../composables/useTraineeWorkoutLogs'
import type { TraineeWorkoutSession } from '../types'
import StudentLogsPanel from './StudentLogsPanel.vue'

const mocks = vi.hoisted(() => ({
  useLogs: vi.fn(),
  fetch: vi.fn(),
  navigate: vi.fn(),
  range: vi.fn(),
  search: vi.fn(),
  page: vi.fn(),
}))
vi.mock('../composables/useTraineeWorkoutLogs', () => ({ useTraineeWorkoutLogs: mocks.useLogs }))
let state: UseTraineeWorkoutLogsReturn
const log: TraineeWorkoutSession = {
  id: 1,
  title: '推日',
  note: null,
  start_time: '2026-10-27T00:00:00Z',
  end_time: null,
  duration_minutes: null,
  total_volume: 100,
  sets: [],
}
const stubs = {
  WorkoutLogToolbar: {
    props: ['viewMode', 'keyword', 'anchorDate', 'dateRange'],
    template: '<div />',
  },
  StudentWorkoutCalendar: {
    props: ['viewMode', 'dateRange', 'logDays', 'isRangeIncomplete'],
    template: '<div />',
  },
  TraineeWorkoutLogCard: {
    props: ['log'],
    template: '<button @click="$emit(\'open\', log)">{{ log.title }}</button>',
  },
  TraineeWorkoutLogDetail: { props: ['visible', 'log'], template: '<div />' },
  BaseLoading: { props: ['active'], template: '<div />' },
  BaseLoadError: { template: '<button @click="$emit(\'retry\')">重試</button>' },
  BaseEmptyState: { props: ['title'], template: '<p>{{ title }}</p>' },
  ElPagination: { props: ['total', 'pageSize'], template: '<div />' },
  ElIcon: true,
  'i-ep-calendar': true,
}
function mountPanel(): VueWrapper {
  return mount(StudentLogsPanel, { props: { relationshipId: 8 }, global: { stubs } })
}
enableAutoUnmount(afterEach)

describe('StudentLogsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state = {
      isLoading: ref(false),
      loadError: ref(false),
      list: ref([log]),
      total: ref(1),
      queryParams: reactive({ keyword: '', page: 1, per_page: 10 }),
      viewMode: ref('week'),
      anchorDate: ref(new Date(2026, 9, 27)),
      dateRange: computed(() => ({ start: '2026-10-26', end: '2026-11-01' })),
      logDays: computed(() => [{ date: '2026-10-27', logs: state.list.value }]),
      isRangeIncomplete: computed(() => state.total.value > state.list.value.length),
      fetchData: mocks.fetch,
      navigateDate: mocks.navigate,
      handleDateRangeUpdate: mocks.range,
      handleSearch: mocks.search,
      changePage: mocks.page,
    }
    mocks.useLogs.mockReturnValue(state)
  })

  it('週月曆顯示區間資料，toolbar 更新和事件委派正確；開啟與關閉所選紀錄明細', async () => {
    const wrapper = mountPanel()
    expect(mocks.useLogs).toHaveBeenCalledWith(8)
    const calendar = wrapper.getComponent(stubs.StudentWorkoutCalendar)
    expect(calendar.props()).toMatchObject({
      viewMode: 'week',
      logDays: [{ date: '2026-10-27', logs: [log] }],
    })
    const toolbar = wrapper.getComponent(stubs.WorkoutLogToolbar)
    const range = { start: '2026-10-01', end: '2026-10-31' }
    toolbar.vm.$emit('update:keyword', '腿')
    toolbar.vm.$emit('update:view-mode', 'month')
    toolbar.vm.$emit('update:date-range', range)
    toolbar.vm.$emit('navigate', -1)
    toolbar.vm.$emit('search')
    expect(state.queryParams.keyword).toBe('腿')
    expect(state.viewMode.value).toBe('month')
    expect(mocks.range).toHaveBeenCalledWith(range)
    expect(mocks.navigate).toHaveBeenCalledWith(-1)
    expect(mocks.search).toHaveBeenCalledTimes(1)
    calendar.vm.$emit('open', log)
    await wrapper.vm.$nextTick()
    const detail = wrapper.getComponent(stubs.TraineeWorkoutLogDetail)
    expect(detail.props()).toMatchObject({ visible: true, log })
    detail.vm.$emit('update:visible', false)
    await wrapper.vm.$nextTick()
    expect(detail.props('visible')).toBe(false)
  })

  it('載入隱藏結果，錯誤提供重試；資料不完整有警示，自訂空結果有說明', async () => {
    state.isLoading.value = true
    const wrapper = mountPanel()
    expect(wrapper.text()).toContain('正在查詢訓練紀錄')
    expect(wrapper.findComponent(stubs.StudentWorkoutCalendar).exists()).toBe(false)
    state.isLoading.value = false
    state.loadError.value = true
    await wrapper.vm.$nextTick()
    await wrapper.getComponent(stubs.BaseLoadError).trigger('click')
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    state.loadError.value = false
    state.total.value = 501
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('此區間紀錄較多')
    expect(wrapper.getComponent(stubs.StudentWorkoutCalendar).props('isRangeIncomplete')).toBe(true)
    state.viewMode.value = 'custom'
    state.total.value = 0
    state.list.value = []
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('找不到訓練紀錄')
    expect(wrapper.findComponent(stubs.StudentWorkoutCalendar).exists()).toBe(false)
  })

  it('自訂結果以日期分組、顯示筆數並分頁，卡片可開啟明細', async () => {
    state.viewMode.value = 'custom'
    state.total.value = 11
    const wrapper = mountPanel()
    expect(wrapper.text()).toContain('此區間共 11 筆 · 本頁 1 筆')
    expect(wrapper.text()).toContain('2026-10-27')
    await wrapper.getComponent(stubs.TraineeWorkoutLogCard).trigger('click')
    expect(wrapper.getComponent(stubs.TraineeWorkoutLogDetail).props()).toMatchObject({
      visible: true,
      log,
    })
    expect(wrapper.getComponent(stubs.ElPagination).props()).toMatchObject({
      total: 11,
      pageSize: 10,
    })
    wrapper.getComponent(stubs.ElPagination).vm.$emit('current-change', 2)
    expect(mocks.page).toHaveBeenCalledWith(2)
  })
})
