import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createFinanceCategory } from '../test/fixtures'
import CategoryRow from './CategoryRow.vue'

const ElButtonStub = defineComponent({
  name: 'ElButton',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('button', attrs, slots.default?.())
  },
})

const SlotStub = defineComponent({
  setup(_, { slots }) {
    return () => h('span', slots.default?.())
  },
})

function mountRow(
  category = createFinanceCategory(),
  allCategories = [category],
): ReturnType<typeof mount> {
  return mount(CategoryRow, {
    props: { category, allCategories },
    global: {
      stubs: {
        ElButton: ElButtonStub,
        ElIcon: SlotStub,
        ElTag: SlotStub,
        'i-ep-delete': true,
        'i-ep-edit': true,
      },
    },
  })
}

describe('CategoryRow', () => {
  it('自訂分類顯示色彩與具名稱的編輯／刪除操作', async () => {
    const category = createFinanceCategory({ name: '餐飲', color: '#ff0000', icon: '🍜' })
    const wrapper = mountRow(category)

    expect(wrapper.text()).toContain('🍜')
    expect(wrapper.text()).toContain('#ff0000')
    const edit = wrapper.get('button[aria-label="編輯分類「餐飲」"]')
    const remove = wrapper.get('button[aria-label="刪除分類「餐飲」"]')
    await edit.trigger('click')
    await remove.trigger('click')

    expect(wrapper.emitted('edit')?.[0]).toEqual([category])
    expect(wrapper.emitted('delete')?.[0]).toEqual([category])
  })

  it('顯示完整子分類並對子項送出正確資料', async () => {
    const parent = createFinanceCategory({ id: 1, name: '餐飲' })
    const child = createFinanceCategory({ id: 2, name: '早餐', parent_id: 1 })
    const wrapper = mountRow(parent, [parent, child])

    expect(wrapper.text()).toContain('1 個子分類')
    const editChild = wrapper.get('button[aria-label="編輯分類「早餐」"]')
    await editChild.trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([child])
  })

  it('L-097：disabled 時父分類與子分類的編輯／刪除按鈕都停用', () => {
    const parent = createFinanceCategory({ id: 1, name: '餐飲' })
    const child = createFinanceCategory({ id: 2, name: '早餐', parent_id: 1 })
    const wrapper = mount(CategoryRow, {
      props: { category: parent, allCategories: [parent, child], disabled: true },
      global: {
        stubs: {
          ElButton: ElButtonStub,
          ElIcon: SlotStub,
          ElTag: SlotStub,
          'i-ep-delete': true,
          'i-ep-edit': true,
        },
      },
    })

    const buttons = wrapper.findAll('button')
    expect(buttons).toHaveLength(4)
    for (const button of buttons) expect(button.attributes('disabled')).toBeDefined()
  })

  it('系統分類及系統子分類不顯示修改操作', () => {
    const parent = createFinanceCategory({ id: 1, name: '系統支出', is_system: true })
    const child = createFinanceCategory({
      id: 2,
      name: '系統早餐',
      is_system: true,
      parent_id: 1,
    })
    const wrapper = mountRow(parent, [parent, child])

    expect(wrapper.text()).toContain('系統預設')
    expect(wrapper.findAll('button')).toHaveLength(0)
  })
})
