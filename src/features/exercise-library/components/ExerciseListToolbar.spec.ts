import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
  afterEach(() => {
    vi.useRealTimers()
  })

  it('輸入關鍵字後 debounce 自動搜尋，比照食物庫', async () => {
    vi.useFakeTimers()
    const wrapper = mountToolbar()

    wrapper.findComponent(BaseListToolbarStub).vm.$emit('update:keyword', '深蹲')
    expect(wrapper.emitted('update:keyword')).toEqual([['深蹲']])
    expect(wrapper.emitted('search')).toBeUndefined()

    vi.advanceTimersByTime(500)
    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('清空關鍵字時立即搜尋', async () => {
    const wrapper = mountToolbar({ keyword: '深蹲' })

    wrapper.findComponent(BaseListToolbarStub).vm.$emit('update:keyword', '')
    await nextTick()

    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('L-005：清除按鈕同一個手勢先後觸發 update:keyword 與 search，只搜尋一次', async () => {
    const wrapper = mountToolbar({ keyword: '深蹲' })
    const toolbar = wrapper.findComponent(BaseListToolbarStub)

    toolbar.vm.$emit('update:keyword', '')
    toolbar.vm.$emit('search')
    await nextTick()

    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('debounce 等待中按 Enter 只搜尋一次', async () => {
    vi.useFakeTimers()
    const wrapper = mountToolbar()
    const toolbar = wrapper.findComponent(BaseListToolbarStub)

    toolbar.vm.$emit('update:keyword', '深蹲')
    toolbar.vm.$emit('search')
    await vi.advanceTimersByTimeAsync(500)

    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('從下拉選單選擇 scope 會更新 scope 並立即搜尋（含僅公開、未用過）', async () => {
    const wrapper = mountToolbar({ scope: 'smart' })
    const scopeSelect = wrapper.findAllComponents(ElSelectStub)[0]!

    scopeSelect.vm.$emit('update:modelValue', 'unused_public')
    await nextTick()
    scopeSelect.vm.$emit('update:modelValue', 'public')
    await nextTick()

    expect(wrapper.emitted('update:scope')).toEqual([['unused_public'], ['public']])
    expect(wrapper.emitted('search')).toHaveLength(2)
  })

  it('排序欄位與方向更新後觸發 search，icon button 有 accessible name', async () => {
    const wrapper = mountToolbar()
    wrapper.findAllComponents(ElSelectStub)[1]!.vm.$emit('update:modelValue', 'name')
    await nextTick() // 兩個獨立的使用者操作，不在同一個同步回合
    await wrapper.get('button[aria-label="切換排序方向"]').trigger('click')

    expect(wrapper.emitted('update:sortBy')).toEqual([['name']])
    expect(wrapper.emitted('update:order')).toEqual([['asc']])
    expect(wrapper.emitted('search')).toHaveLength(2)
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
