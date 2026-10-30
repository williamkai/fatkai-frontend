import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFinanceGoal } from '../test/fixtures'
import GoalCard from './GoalCard.vue'

const mocks = vi.hoisted(() => ({
  amountHidden: false,
}))

vi.mock('../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: ref(mocks.amountHidden),
    maskAmount: (value: string): string => (mocks.amountHidden ? '****' : value),
    toggleAmountHidden: vi.fn(),
  }),
}))

const BaseCardActionsStub = defineComponent({
  name: 'BaseCardActions',
  emits: {
    edit: (): boolean => true,
    delete: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete'),
      ])
  },
})

const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  props: {
    disabled: Boolean,
    loading: Boolean,
  },
  setup(props, { attrs, slots }) {
    return () =>
      h(
        'button',
        { ...attrs, disabled: props.disabled, 'data-loading': props.loading },
        slots.default?.(),
      )
  },
})

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('span', slots.default?.())
  },
})

function mountCard(goal = createFinanceGoal(), archiving = false): ReturnType<typeof mount> {
  return mount(GoalCard, {
    props: { goal, archiving },
    global: {
      stubs: {
        BaseCard: defineComponent({
          setup(_, { slots }) {
            return () => h('section', slots.default?.())
          },
        }),
        BaseCardActions: BaseCardActionsStub,
        ElButton: ElButtonStub,
        ElIcon: SlotStub,
        ElProgress: true,
        ElTag: SlotStub,
        'i-ep-calendar': true,
        'i-ep-link': true,
      },
    },
  })
}

describe('GoalCard', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  beforeEach(() => {
    mocks.amountHidden = false
  })

  it('小數金額保留兩位內小數，不把差額四捨五入成 $0', () => {
    const wrapper = mountCard(createFinanceGoal({ current_amount: 999.6, target_amount: 1000 }))

    expect(wrapper.text()).toContain('$999.6')
    expect(wrapper.text()).toContain('$1,000')
    expect(wrapper.text()).toContain('$0.4')
  })

  it('顯示進行中目標金額、剩餘、日期與綁定帳戶', async () => {
    const goal = createFinanceGoal({ note: '日本行' })
    const wrapper = mountCard(goal)

    expect(wrapper.text()).toContain('$25,000')
    expect(wrapper.text()).toContain('$100,000')
    expect(wrapper.text()).toContain('$75,000')
    expect(wrapper.text()).toContain('日常帳戶')
    expect(wrapper.text()).toContain('日本行')

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([goal])
    expect(wrapper.emitted('delete')?.[0]).toEqual([goal.id])
  })

  it('依使用者本地曆日顯示目標日期', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    const goal = createFinanceGoal({ target_date: '2027-01-31' })
    const wrapper = mountCard(goal)
    const expectedDateLabel = new Date(2027, 0, 31).toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })

    expect(wrapper.text()).toContain(expectedDateLabel)
  })

  it('已完成目標可提高或封存，封存中按鈕 disabled/loading', async () => {
    const goal = createFinanceGoal({ status: 'completed', progress_percentage: 120 })
    const wrapper = mountCard(goal, true)
    const archive = wrapper.findAll('button').find((button) => button.text().includes('結束封存'))

    expect(wrapper.text()).toContain('已完成')
    expect(wrapper.text()).not.toContain('距目標')
    expect(archive?.attributes('disabled')).toBeDefined()
    expect(archive?.attributes('data-loading')).toBe('true')

    await wrapper.setProps({ archiving: false })
    await archive?.trigger('click')
    expect(wrapper.emitted('archive')?.[0]).toEqual([goal])
  })

  it('隱藏模式遮住目前、目標與剩餘金額', () => {
    mocks.amountHidden = true
    const wrapper = mountCard()

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('25,000')
    expect(wrapper.text()).not.toContain('100,000')
    expect(wrapper.text()).not.toContain('75,000')
  })
})
