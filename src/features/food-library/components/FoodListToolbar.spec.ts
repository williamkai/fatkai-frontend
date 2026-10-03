import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import FoodListToolbar from './FoodListToolbar.vue'

const BaseListToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  emits: ['update:keyword', 'update:viewMode', 'search'],
  setup(_, { slots }) {
    return () =>
      h('div', { 'data-test': 'base-list-toolbar' }, [
        slots['search-append']?.(),
        slots.actions?.(),
      ])
  },
})

const ElSelectStub = defineComponent({
  name: 'ElSelect',
  emits: ['update:modelValue'],
  setup() {
    return () => h('div')
  },
})

function mountToolbar() {
  return mount(FoodListToolbar, {
    props: { scope: 'smart', order: 'desc' },
    global: {
      stubs: {
        BaseListToolbar: BaseListToolbarStub,
        ElSelect: ElSelectStub,
        ElOption: true,
      },
    },
  })
}

describe('FoodListToolbar', () => {
  it('切換範圍時更新 scope 並立即搜尋', async () => {
    const wrapper = mountToolbar()

    wrapper.findAllComponents(ElSelectStub)[0]!.vm.$emit('update:modelValue', 'unused_public')
    await flushPromises()

    expect(wrapper.emitted('update:scope')).toEqual([['unused_public']])
    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('切換排序方向時更新 order 並立即搜尋', async () => {
    const wrapper = mountToolbar()

    await wrapper.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('update:order')).toEqual([['asc']])
    expect(wrapper.emitted('search')).toHaveLength(1)
  })

  it('L-056：排序方向按鈕有名稱，並隨方向切換反映目前排序', async () => {
    const wrapper = mountToolbar()
    const button = wrapper.get('button')

    expect(button.attributes('aria-label')).toBe('切換排序方向（目前：由高到低）')
    await wrapper.setProps({ order: 'asc' })
    expect(wrapper.get('button').attributes('aria-label')).toBe('切換排序方向（目前：由低到高）')
  })

  it('選擇排序欄位時傳出新欄位並立即搜尋', async () => {
    const wrapper = mountToolbar()

    wrapper.findAllComponents(ElSelectStub)[1]!.vm.$emit('update:modelValue', 'calories')
    await flushPromises()

    expect(wrapper.emitted('update:sortBy')).toEqual([['calories']])
    expect(wrapper.emitted('search')).toHaveLength(1)
  })
})
