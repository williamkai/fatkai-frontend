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
    const DrawerStub = defineComponent({
      name: 'FoodFilterDrawer',
      props: { visible: Boolean },
      emits: ['update:visible', 'apply'],
      setup() {
        return () => h('div')
      },
    })
    const categories = [{ id: 3, code: 'drink', name: '飲料', sort_order: 1, is_active: true }]
    const mountWithFilters = (props: Record<string, unknown> = {}) =>
      mount(FoodListToolbar, {
        props: {
          scope: 'smart',
          order: 'desc',
          vendors,
          categories,
          channelOptions: [{ value: 'convenience_store', label: '超商' }],
          ...props,
        },
        global: {
          stubs: {
            BaseListToolbar: BottomToolbarStub,
            FoodFilterDrawer: DrawerStub,
            ElSelect: ElSelectStub,
            ElOption: true,
          },
        },
      })
    const drawerOf = (wrapper: ReturnType<typeof mountWithFilters>) =>
      wrapper.findComponent(DrawerStub)

    it('沒有任何清單時不顯示篩選按鈕', () => {
      const wrapper = mount(FoodListToolbar, {
        props: { scope: 'smart', order: 'desc' },
        global: {
          stubs: {
            BaseListToolbar: BottomToolbarStub,
            FoodFilterDrawer: DrawerStub,
            ElSelect: ElSelectStub,
          },
        },
      })
      expect(wrapper.find('[aria-label="開啟篩選"]').exists()).toBe(false)
    })

    it('點篩選按鈕開啟抽屜', async () => {
      const wrapper = mountWithFilters()

      await wrapper.get('[aria-label="開啟篩選"]').trigger('click')

      expect(drawerOf(wrapper).props('visible')).toBe(true)
    })

    it('已套用的篩選顯示為標籤與數量，點標籤移除並立即搜尋', async () => {
      const wrapper = mountWithFilters({ vendorId: 1, categoryId: 3 })

      expect(wrapper.get('[aria-label="開啟篩選"]').text()).toContain('2')
      await wrapper.get('[aria-label="移除篩選：全家"]').trigger('click')
      await flushPromises()

      expect(wrapper.emitted('update:vendorId')).toEqual([[undefined]])
      expect(wrapper.emitted('search')).toHaveLength(1)
      expect(wrapper.find('[aria-label="移除篩選：飲料"]').exists()).toBe(true)
    })

    it('抽屜按套用：一次送出三個條件，只搜尋一次', async () => {
      const wrapper = mountWithFilters({ vendorId: 2 })

      drawerOf(wrapper).vm.$emit('apply', {
        channel: 'convenience_store',
        vendorId: 1,
        categoryId: 3,
      })
      await flushPromises()

      expect(wrapper.emitted('update:channel')).toEqual([['convenience_store']])
      expect(wrapper.emitted('update:vendorId')).toEqual([[1]])
      expect(wrapper.emitted('update:categoryId')).toEqual([[3]])
      expect(wrapper.emitted('search')).toHaveLength(1)
    })

    it('套用空的篩選會清掉全部條件，且只搜尋一次', async () => {
      const wrapper = mountWithFilters({ channel: 'convenience_store', vendorId: 1, categoryId: 3 })

      drawerOf(wrapper).vm.$emit('apply', {})
      await flushPromises()

      expect(wrapper.emitted('update:channel')).toEqual([[undefined]])
      expect(wrapper.emitted('update:vendorId')).toEqual([[undefined]])
      expect(wrapper.emitted('update:categoryId')).toEqual([[undefined]])
      expect(wrapper.emitted('search')).toHaveLength(1)
    })
  })
})
