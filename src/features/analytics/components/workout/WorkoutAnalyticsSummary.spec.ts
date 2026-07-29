import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import AnalyticsSegmentedControl from '../AnalyticsSegmentedControl.vue'
import type { SummaryPartGroup, SummaryPivotExercise } from '../../types'
import WorkoutAnalyticsSummary from './WorkoutAnalyticsSummary.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  props: {
    title: { type: String, required: true },
  },
  setup(props) {
    return () => h('div', { 'data-test': 'empty' }, props.title)
  },
})

function createExercise(exerciseId: number, exerciseName: string): SummaryPivotExercise {
  return {
    exerciseId,
    exerciseName,
    dates: [],
    rows: [],
    dailyRecords: [],
  }
}

const groups: SummaryPartGroup[] = [
  {
    partName: '胸::上胸',
    exercises: [createExercise(7, '上斜臥推'), createExercise(8, '飛鳥')],
  },
  {
    partName: '背',
    exercises: [createExercise(9, '划船')],
  },
]

describe('WorkoutAnalyticsSummary', () => {
  it('從複合 key 同步部位，切換部位時選取該部位第一個動作', async () => {
    const wrapper = mount(WorkoutAnalyticsSummary, {
      props: {
        selectedSummaryKey: '胸::上胸::8',
        summary: { totalParts: 2, totalExercises: 3, totalRecords: 5 },
        hasDashboardData: true,
        summaryPartGroups: groups,
      },
      global: {
        components: { AnalyticsSegmentedControl },
        stubs: {
          BaseCard: BaseCardStub,
          BaseEmptyState: BaseEmptyStateStub,
        },
      },
    })

    expect(wrapper.text()).toContain('健身分析總覽')
    expect(wrapper.text()).toContain('飛鳥')
    const backButton = wrapper.findAll('button').find((button) => button.text() === '背')
    await backButton?.trigger('click')

    expect(wrapper.emitted('update:selectedSummaryKey')).toEqual([['背::9']])
  })

  it('同部位切換動作更新 key，dashboard 有資料但 groups 空時顯示原因', async () => {
    const wrapper = mount(WorkoutAnalyticsSummary, {
      props: {
        selectedSummaryKey: '胸::上胸::7',
        summary: { totalParts: 1, totalExercises: 2, totalRecords: 2 },
        hasDashboardData: true,
        summaryPartGroups: groups.slice(0, 1),
      },
      global: {
        components: { AnalyticsSegmentedControl },
        stubs: {
          BaseCard: BaseCardStub,
          BaseEmptyState: BaseEmptyStateStub,
        },
      },
    })
    const flyButton = wrapper.findAll('button').find((button) => button.text() === '飛鳥')
    await flyButton?.trigger('click')
    expect(wrapper.emitted('update:selectedSummaryKey')).toEqual([['胸::上胸::8']])

    await wrapper.setProps({ summaryPartGroups: [] })
    expect(wrapper.text()).toContain('目前篩選條件下沒有資料')
  })
})
