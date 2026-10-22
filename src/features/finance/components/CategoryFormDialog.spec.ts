import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it } from 'vitest'
import type { CategoryType } from '../types'
import { createFinanceCategory } from '../test/fixtures'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputNumberStub,
  ElInputStub,
  ElOptionStub,
  ElSelectStub,
  SlotStub,
} from '../test/componentStubs'
import CategoryFormDialog from './CategoryFormDialog.vue'
import { expectMaxLengthRule } from '../test/maxLengthAssert'

interface CategoryFormState {
  category_type: CategoryType
  name: string
  icon: string
  color: string
  parent_id: number | null
  sort_order: number
}

const expenseParent = createFinanceCategory({ id: 1, name: '餐飲' })
const incomeParent = createFinanceCategory({
  id: 2,
  name: '薪資',
  category_type: 'income',
})

function mountDialog(
  editItem: ReturnType<typeof createFinanceCategory> | null = null,
  loading = false,
): ReturnType<typeof mount> {
  return mount(CategoryFormDialog, {
    props: {
      modelValue: true,
      editItem,
      incomeCategories: [incomeParent],
      expenseCategories: [expenseParent],
      loading,
    },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: createElFormStub(),
        ElFormItem: ElFormItemStub,
        ElIcon: SlotStub,
        ElInput: ElInputStub,
        ElInputNumber: ElInputNumberStub,
        ElOption: ElOptionStub,
        ElSelect: ElSelectStub,
        ElTag: SlotStub,
        'i-ep-check': true,
        'i-ep-close': true,
      },
    },
  })
}

function formModel(wrapper: ReturnType<typeof mount>): CategoryFormState {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as CategoryFormState
}

describe('CategoryFormDialog', () => {
  it('新增分類送出類型、父分類、emoji、色彩與排序', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.name = '早餐'
    model.icon = '🥪'
    model.parent_id = 1
    model.sort_order = 3
    await wrapper.get('button[title="#3B82F6"]').trigger('click')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        category_type: 'expense',
        name: '早餐',
        icon: '🥪',
        color: '#3B82F6',
        parent_id: 1,
        sort_order: 3,
      },
    ])
  })

  it('切換收入／支出類型會清除原父分類並切換選項來源', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.parent_id = 1
    const incomeButton = wrapper.findAll('button').find((button) => button.text().includes('收入'))

    await incomeButton?.trigger('click')
    await nextTick()

    expect(model.category_type).toBe('income')
    expect(model.parent_id).toBeNull()
    expect(wrapper.text()).toContain('薪資')
  })

  it('編輯模式鎖定類型與父分類，只送出可修改欄位', async () => {
    const editItem = createFinanceCategory({
      id: 4,
      name: '早餐',
      parent_id: 1,
      parent: {
        id: 1,
        name: '餐飲',
        icon: '🍜',
        color: null,
      },
    })
    const wrapper = mountDialog(editItem)
    const model = formModel(wrapper)
    model.name = '  早午餐  ' // L-013：送出前 trim
    model.icon = ''
    await wrapper.get('button[title="無顏色"]').trigger('click')

    expect(wrapper.text()).toContain('父分類建立後不可變更')
    expect(
      wrapper
        .findAll('button')
        .filter((button) => button.text().includes('收入'))[0]
        ?.attributes('disabled'),
    ).toBeDefined()
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: '早午餐',
        icon: undefined,
        color: null,
        sort_order: editItem.sort_order,
      },
      4,
    ])
  })

  it('loading 時即使收到程式化 confirm 也不送出', async () => {
    const wrapper = mountDialog(null, true)

    wrapper.getComponent(BaseFormDialogStub).vm.$emit('confirm')
    await nextTick()

    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('C-X03-1：名稱 100 字上限（對齊後端 category_schema）', () => {
    expectMaxLengthRule(mountDialog(), 'name', 100)
  })
})
