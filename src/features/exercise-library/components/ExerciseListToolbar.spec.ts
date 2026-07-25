import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import ExerciseListToolbar from './ExerciseListToolbar.vue'

const BaseListToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  emits: ['search', 'update:keyword', 'update:viewMode'],
  setup(_, { slots }) {
    return () => h('div', [slots['search-append']?.(), slots.actions?.(), slots.bottom?.()])
  },
})

const ElSelectStub = defineComponent({
  name: 'ElSelect',
  emits: ['update:modelValue'],
  setup() {
    return () => h('div', { 'data-test': 'sort-select' })
  },
})

const ElTooltipStub = defineComponent({
  name: 'ElTooltip',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function mountToolbar(
  props: Partial<{
    keyword: string
    order: string
    scope: 'all' | 'mine' | 'smart'
  }> = {},
) {
  return mount(ExerciseListToolbar, {
    props: {
      keyword: '',
      order: 'desc',
      scope: 'smart',
      ...props,
    },
    global: {
      stubs: {
        BaseListToolbar: BaseListToolbarStub,
        ElIcon: true,
        ElOption: true,
        ElSelect: ElSelectStub,
        ElTooltip: ElTooltipStub,
        IEpSort: true,
      },
    },
  })
}

describe('ExerciseListToolbar', () => {
  it('scope 依 smart → mine → all → smart 循環並立即搜尋', async () => {
    const smart = mountToolbar({ scope: 'smart' })
    await smart.findAll('button')[0]!.trigger('click')
    expect(smart.emitted('update:scope')).toEqual([['mine']])
    expect(smart.emitted('search')).toHaveLength(1)

    const mine = mountToolbar({ scope: 'mine' })
    await mine.findAll('button')[0]!.trigger('click')
    expect(mine.emitted('update:scope')).toEqual([['all']])

    const all = mountToolbar({ scope: 'all' })
    await all.findAll('button')[0]!.trigger('click')
    expect(all.emitted('update:scope')).toEqual([['smart']])
  })

  it('排序欄位與方向更新後觸發 sortChange，icon button 有 accessible name', async () => {
    const wrapper = mountToolbar()
    wrapper.findComponent(ElSelectStub).vm.$emit('update:modelValue', 'name')
    await wrapper.get('button[aria-label="切換排序方向"]').trigger('click')

    expect(wrapper.emitted('update:sortBy')).toEqual([['name']])
    expect(wrapper.emitted('update:order')).toEqual([['asc']])
    expect(wrapper.emitted('sortChange')).toHaveLength(2)
  })

  it('點擊不同部位會更新關鍵字並搜尋，重點擊目前部位不重打', async () => {
    const wrapper = mountToolbar({ keyword: '胸' })
    const buttons = wrapper.findAll('button')
    const back = buttons.find((button) => button.text() === '背')
    const chest = buttons.find((button) => button.text() === '胸')
    if (!back || !chest) throw new Error('Body-part buttons were not rendered')

    await back.trigger('click')
    expect(wrapper.emitted('update:keyword')).toEqual([['背']])
    expect(wrapper.emitted('search')).toHaveLength(1)

    await chest.trigger('click')
    expect(wrapper.emitted('search')).toHaveLength(1)
  })
})
