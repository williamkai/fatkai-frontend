import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import WeightTrendPanel from './WeightTrendPanel.vue'

const EmptyStateStub = {
  name: 'BaseEmptyState',
  props: ['title', 'actionLabel'],
  emits: ['action'],
  template: '<div data-test="empty-state" @click="$emit(\'action\')">{{ title }}</div>',
}

function mountPanel(props: {
  data: null
  isLoading: boolean
  hasFetched: boolean
}): ReturnType<typeof mount> {
  return mount(WeightTrendPanel, {
    props: {
      startDate: '2026-07-01',
      endDate: '2026-07-31',
      hasPendingFilterChange: false,
      hasData: false,
      ...props,
    },
    global: {
      stubs: {
        WeightTrendToolbar: true,
        WeightTrendSummary: true,
        WeightTrendChart: true,
        WeightTrendWeeklyChart: true,
        WeightTrendGoalCard: true,
        BaseLoading: true,
        BaseCard: true,
        BaseEmptyState: EmptyStateStub,
      },
    },
  })
}

describe('WeightTrendPanel', () => {
  it('已嘗試載入但沒有資料時顯示失敗畫面，重新載入會觸發 search', async () => {
    const wrapper = mountPanel({ data: null, isLoading: false, hasFetched: true })

    expect(wrapper.get('[data-test="empty-state"]').text()).toBe('載入失敗')
    await wrapper.get('[data-test="empty-state"]').trigger('click')
    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('尚未載入或載入中不顯示失敗畫面', () => {
    expect(
      mountPanel({ data: null, isLoading: false, hasFetched: false })
        .find('[data-test="empty-state"]')
        .exists(),
    ).toBe(false)
    expect(
      mountPanel({ data: null, isLoading: true, hasFetched: true })
        .find('[data-test="empty-state"]')
        .exists(),
    ).toBe(false)
  })
})
