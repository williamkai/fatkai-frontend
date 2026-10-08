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

  describe('廠商／通路／分類篩選', () => {
    const vendors = [
      {
        id: 1,
        code: 'fm',
        name: '全家',
        channel: 'convenience_store',
        channel_label: '超商',
        sort_order: 1,
        is_active: true,
      },
      {
        id: 2,
        code: 'mc',
        name: '麥當勞',
        channel: 'fast_food',
        channel_label: '速食',
        sort_order: 2,
        is_active: true,
      },
    ]
    const BottomToolbarStub = defineComponent({
      name: 'BaseListToolbar',
      setup(_, { slots }) {
        return () => h('div', [slots['search-append']?.(), slots.actions?.(), slots.bottom?.()])
      },
    })
    const mountWithFilters = (props: Record<string, unknown> = {}) =>
      mount(FoodListToolbar, {
        props: {
          scope: 'smart',
          order: 'desc',
          vendors,
          channelOptions: [{ value: 'convenience_store', label: '超商' }],
          ...props,
        },
        global: {
          stubs: { BaseListToolbar: BottomToolbarStub, ElSelect: ElSelectStub, ElOption: true },
        },
      })
    const selectByLabel = (wrapper: ReturnType<typeof mountWithFilters>, label: string) =>
      wrapper
        .findAllComponents(ElSelectStub)
        .find((select) => select.attributes('aria-label') === label)!

    it('沒有任何清單時整列篩選隱藏', () => {
      const wrapper = mount(FoodListToolbar, {
        props: { scope: 'smart', order: 'desc' },
        global: {
          stubs: { BaseListToolbar: BottomToolbarStub, ElSelect: ElSelectStub, ElOption: true },
        },
      })
      expect(
        wrapper.findAllComponents(ElSelectStub).map((s) => s.attributes('aria-label')),
      ).not.toContain('依廠商篩選')
    })

    it('選通路時 emit 並立即搜尋；已選廠商不屬於該通路則一併清除', async () => {
      const wrapper = mountWithFilters({ vendorId: 2 })

      selectByLabel(wrapper, '依通路篩選').vm.$emit('update:modelValue', 'convenience_store')
      await flushPromises()

      expect(wrapper.emitted('update:channel')).toEqual([['convenience_store']])
      expect(wrapper.emitted('update:vendorId')).toEqual([[undefined]])
      expect(wrapper.emitted('search')).toHaveLength(1)
    })

    it('已選廠商屬於新通路時保留廠商', async () => {
      const wrapper = mountWithFilters({ vendorId: 1 })

      selectByLabel(wrapper, '依通路篩選').vm.$emit('update:modelValue', 'convenience_store')
      await flushPromises()

      expect(wrapper.emitted('update:vendorId')).toBeUndefined()
    })

    it('清除分類（空字串）送出 undefined，而不是空字串', async () => {
      const wrapper = mountWithFilters({ categoryId: 3 })

      selectByLabel(wrapper, '依分類篩選').vm.$emit('update:modelValue', '')
      await flushPromises()

      expect(wrapper.emitted('update:categoryId')).toEqual([[undefined]])
    })
  })
})
