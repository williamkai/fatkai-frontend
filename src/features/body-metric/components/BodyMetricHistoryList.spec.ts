import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import BodyMetricHistoryList from './BodyMetricHistoryList.vue'

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('article', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const BaseListActionsStub = defineComponent({
  name: 'BaseListActions',
  emits: {
    delete: (): boolean => true,
    edit: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete') }),
      ])
  },
})

describe('BodyMetricHistoryList', () => {
  it('顯示歷史數值並保留有效的零值', () => {
    const item = createBodyMetric({ body_fat: 0, tdee: 0 })
    const wrapper = mount(BodyMetricHistoryList, {
      props: { items: [item] },
      global: {
        stubs: {
          BaseListActions: BaseListActionsStub,
          BaseListItem: SlotStub,
        },
      },
    })

    expect(wrapper.text()).toContain('2026-07-25')
    expect(wrapper.text()).toContain('70')
    expect(wrapper.text()).toContain('0%')
    expect(wrapper.text()).toContain('0kcal')
  })

  it('edit 與 delete 皆回傳完整 item 給上層', async () => {
    const item = createBodyMetric()
    const wrapper = mount(BodyMetricHistoryList, {
      props: { items: [item] },
      global: {
        stubs: {
          BaseListActions: BaseListActionsStub,
          BaseListItem: SlotStub,
        },
      },
    })

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([item])
    expect(wrapper.emitted('delete')?.[0]).toEqual([item])
  })
})
