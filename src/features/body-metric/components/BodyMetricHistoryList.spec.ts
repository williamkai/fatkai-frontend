import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createBodyMetric } from '../test/fixtures'
import type { BodyMetricListEntry } from '../types'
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

const STUBS = { BaseListActions: BaseListActionsStub, BaseListItem: SlotStub }

function toEntry(
  item: ReturnType<typeof createBodyMetric>,
  overrides: Partial<BodyMetricListEntry> = {},
): BodyMetricListEntry {
  return {
    key: String(item.id),
    item,
    clientUuid: item.client_uuid,
    syncStatus: 'synced',
    ...overrides,
  }
}

describe('BodyMetricHistoryList', () => {
  it('顯示歷史數值並保留有效的零值', () => {
    const item = createBodyMetric({ body_fat: 0, tdee: 0 })
    const wrapper = mount(BodyMetricHistoryList, {
      props: { entries: [toEntry(item)] },
      global: { stubs: STUBS },
    })

    expect(wrapper.text()).toContain('2026-07-25')
    expect(wrapper.text()).toContain('70')
    expect(wrapper.text()).toContain('0%')
    expect(wrapper.text()).toContain('0kcal')
  })

  it('edit 與 delete 皆回傳完整 entry 給上層', async () => {
    const item = createBodyMetric()
    const entry = toEntry(item)
    const wrapper = mount(BodyMetricHistoryList, {
      props: { entries: [entry] },
      global: { stubs: STUBS },
    })

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([entry])
    expect(wrapper.emitted('delete')?.[0]).toEqual([entry])
  })

  it('待同步草稿顯示 badge', () => {
    const item = createBodyMetric()
    const wrapper = mount(BodyMetricHistoryList, {
      props: { entries: [toEntry(item, { clientUuid: 'c-1', syncStatus: 'pending_create' })] },
      global: { stubs: STUBS },
    })

    expect(wrapper.text()).toContain('待同步')
  })

  it('blocked 草稿顯示提示並可觸發 retry-blocked', async () => {
    const item = createBodyMetric()
    const wrapper = mount(BodyMetricHistoryList, {
      props: { entries: [toEntry(item, { clientUuid: 'c-2', syncStatus: 'blocked' })] },
      global: { stubs: STUBS },
    })

    expect(wrapper.text()).toContain('需先申請 BODY_METRIC 模組')
    const retryButton = wrapper.findAll('button').find((btn) => btn.text() === '重試')
    await retryButton?.trigger('click')
    expect(wrapper.emitted('retry-blocked')?.[0]).toEqual(['c-2'])
  })
})
