import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createDietLogItem } from '../test/fixtures'
import DietLogMealGroup from './DietLogMealGroup.vue'

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('article', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const ListActionsStub = defineComponent({
  name: 'BaseListActions',
  emits: {
    delete: (): boolean => true,
    edit: (): boolean => true,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit-action', onClick: () => emit('edit') }),
        h('button', { 'data-test': 'delete-action', onClick: () => emit('delete') }),
      ])
  },
})

const InputNumberStub = defineComponent({
  name: 'ElInputNumber',
  inheritAttrs: false,
  props: { modelValue: { type: Number, required: true } },
  emits: {
    'update:modelValue': (value: number | null): boolean => value === null || value > 0,
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'serving-input',
        'data-value': props.modelValue,
        onClick: () => emit('update:modelValue', 2.5),
      })
  },
})

function mountGroup(
  options: { loading?: boolean; items?: ReturnType<typeof createDietLogItem>[] } = {},
): ReturnType<typeof mount> {
  return mount(DietLogMealGroup, {
    props: {
      color: 'bg-orange-300',
      icon: '🍳',
      items: options.items ?? [createDietLogItem()],
      loading: options.loading ?? false,
      title: '早餐',
    },
    global: {
      stubs: {
        BaseListActions: ListActionsStub,
        BaseListItem: SlotStub,
        ElIcon: true,
        ElInputNumber: InputNumberStub,
        FoodNameBrandStack: true,
        'i-ep-check': true,
        'i-ep-plus': true,
      },
    },
  })
}

describe('DietLogMealGroup', () => {
  it('顯示餐點合計、食物資料與 emoji 圖示', () => {
    const wrapper = mountGroup()

    expect(wrapper.text()).toContain('早餐')
    expect(wrapper.text()).toContain('共 180.0 kcal')
    expect(wrapper.text()).toContain('× 1.5')
    expect(wrapper.text()).toContain('🍳')
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('圖片圖示使用裝飾性 alt，空清單可由語意按鈕新增', async () => {
    const wrapper = mount(DietLogMealGroup, {
      props: {
        color: 'bg-green-300',
        icon: '/images/lunch.png',
        items: [],
        loading: false,
        title: '午餐',
      },
      global: { stubs: { ElIcon: true, 'i-ep-plus': true } },
    })

    expect(wrapper.get('img').attributes('alt')).toBe('')
    await wrapper.get('button[aria-label="紀錄午餐"]').trigger('click')
    expect(wrapper.emitted('add')).toHaveLength(1)
  })

  it('可編輯份數並送出 id 與新數值，也可刪除指定項目', async () => {
    const wrapper = mountGroup()

    await wrapper.get('[data-test="edit-action"]').trigger('click')
    expect(wrapper.get('[data-test="serving-input"]').attributes('data-value')).toBe('1.5')
    await wrapper.get('[data-test="serving-input"]').trigger('click')
    await wrapper.get('button[aria-label="確認更新 雞胸肉"]').trigger('click')
    await wrapper.get('[data-test="delete-action"]').trigger('click')

    expect(wrapper.emitted('update')?.[0]).toEqual([1, 2.5])
    expect(wrapper.emitted('delete')?.[0]).toEqual([1])
  })

  it('N40：清空份數不送出更新，保留編輯狀態供重新輸入', async () => {
    const wrapper = mountGroup()
    await wrapper.get('[data-test="edit-action"]').trigger('click')
    wrapper.findComponent(InputNumberStub).vm.$emit('update:modelValue', null)
    await wrapper.get('button[aria-label="確認更新 雞胸肉"]').trigger('click')
    expect(wrapper.emitted('update')).toBeUndefined()
    expect(wrapper.find('[data-test="serving-input"]').exists()).toBe(true)
  })

  it('載入期間阻擋新增、編輯與刪除事件', async () => {
    const wrapper = mountGroup({ loading: true })

    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.get('button[aria-label="紀錄早餐"]').attributes()).toHaveProperty('disabled')
    await wrapper.get('[data-test="edit-action"]').trigger('click')
    await wrapper.get('[data-test="delete-action"]').trigger('click')

    expect(wrapper.find('[data-test="serving-input"]').exists()).toBe(false)
    expect(wrapper.emitted('delete')).toBeUndefined()
    expect(wrapper.emitted('update')).toBeUndefined()
  })
})
