import { FINANCE_BUDGET_ITEMS_MAX } from '@/features/finance/constants'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElButtonStub,
  ElFormItemStub,
  ElInputNumberStub,
  ElInputStub,
  ElOptionStub,
  ElSelectStub,
  ElSwitchStub,
  SlotStub,
} from '../test/componentStubs'
import { createFinanceBudget, createFinanceCategory } from '../test/fixtures'
import type { CreateBudgetData } from '../types'
import BudgetFormDialog from './BudgetFormDialog.vue'
import { expectMaxLengthRule } from '../test/maxLengthAssert'

const parentCategory = createFinanceCategory({ id: 3, name: '餐飲' })
const childCategory = createFinanceCategory({ id: 4, name: '早餐', parent_id: 3 })

function mountDialog(
  editData: ReturnType<typeof createFinanceBudget> | null = null,
): ReturnType<typeof mount> {
  return mount(BudgetFormDialog, {
    props: {
      modelValue: true,
      editData,
      expenseCategories: [parentCategory, childCategory],
    },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElButton: ElButtonStub,
        ElForm: createElFormStub(),
        ElFormItem: ElFormItemStub,
        ElIcon: SlotStub,
        ElInput: ElInputStub,
        ElInputNumber: ElInputNumberStub,
        ElOption: ElOptionStub,
        ElSelect: ElSelectStub,
        ElSwitch: ElSwitchStub,
        'i-ep-delete': true,
        'i-ep-plus': true,
      },
    },
  })
}

function budgetModel(wrapper: ReturnType<typeof mount>): CreateBudgetData {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as CreateBudgetData
}

describe('BudgetFormDialog', () => {
  it('新增分類列後送出正規化的建立 payload', async () => {
    const wrapper = mountDialog()
    const model = budgetModel(wrapper)
    model.name = '  餐飲預算  ' // 送出前 trim
    model.total_limit_amount = ' 20000 '
    await wrapper
      .findAll('button')
      .find((button) => button.text().includes('新增分類'))
      ?.trigger('click')

    const categorySelect = wrapper
      .findAllComponents(ElSelectStub)
      .find((select) => select.props('placeholder') === '選擇支出分類')
    categorySelect?.vm.$emit('update:modelValue', 3)
    const amountInput = wrapper
      .findAllComponents(ElInputStub)
      .find((input) => input.props('placeholder') === '金額上限')
    amountInput?.vm.$emit('update:modelValue', '8000')
    await nextTick()
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        name: '餐飲預算',
        total_limit_amount: '20000',
        items: [{ category_id: 3, limit_amount: '8000' }],
      }),
    ])
  })

  it('分類明細達到 FINANCE_BUDGET_ITEMS_MAX 上限時，新增分類按鈕停用', async () => {
    const wrapper = mountDialog()
    const add = () => wrapper.findAll('button').find((button) => button.text().includes('新增分類'))

    for (let i = 0; i < FINANCE_BUDGET_ITEMS_MAX; i += 1) {
      await add()?.trigger('click')
      await nextTick()
    }

    expect(wrapper.text()).toContain(`${FINANCE_BUDGET_ITEMS_MAX}/${FINANCE_BUDGET_ITEMS_MAX}`)
    expect(add()?.attributes('disabled')).toBeDefined()

    await add()?.trigger('click')
    const categorySelects = wrapper
      .findAllComponents(ElSelectStub)
      .filter((select) => select.props('placeholder') === '選擇支出分類')
    expect(categorySelects.length).toBe(FINANCE_BUDGET_ITEMS_MAX)
  })

  it('未選分類與零 id 的列略過，負數本機分類 id 仍正常送出', async () => {
    const wrapper = mountDialog()
    budgetModel(wrapper).name = '本機預算'
    const add = wrapper.findAll('button').find((button) => button.text().includes('新增分類'))
    if (!add) throw new Error('Missing add budget category button')
    for (let i = 0; i < 4; i += 1) await add.trigger('click')

    const selects = wrapper
      .findAllComponents(ElSelectStub)
      .filter((select) => select.props('placeholder') === '選擇支出分類')
    const inputs = wrapper
      .findAllComponents(ElInputStub)
      .filter((input) => input.props('placeholder') === '金額上限')
    for (const [index, categoryId] of [null, 0, -3, -4].entries()) {
      selects[index]?.vm.$emit('update:modelValue', categoryId)
      inputs[index]?.vm.$emit('update:modelValue', '100')
    }
    await nextTick()
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('validation-error')).toBeUndefined()
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        items: [
          { category_id: -3, limit_amount: '100' },
          { category_id: -4, limit_amount: '100' },
        ],
      }),
    ])
  })

  it.each([
    [3, 4],
    [4, 3],
    [3, 3],
    [-3, -3],
  ])('分類 %i 與 %i 重複或有父子關係時拒絕送出', async (firstId: number, secondId: number) => {
    const wrapper = mountDialog()
    budgetModel(wrapper).name = '重疊預算'
    const add = wrapper.findAll('button').find((button) => button.text().includes('新增分類'))
    await add?.trigger('click')
    await add?.trigger('click')

    const selects = wrapper
      .findAllComponents(ElSelectStub)
      .filter((select) => select.props('placeholder') === '選擇支出分類')
    selects[0]?.vm.$emit('update:modelValue', firstId)
    selects[1]?.vm.$emit('update:modelValue', secondId)
    const inputs = wrapper
      .findAllComponents(ElInputStub)
      .filter((input) => input.props('placeholder') === '金額上限')
    inputs[0]?.vm.$emit('update:modelValue', '5000')
    inputs[1]?.vm.$emit('update:modelValue', '3000')
    await nextTick()
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('validation-error')?.[0]).toEqual([
      '同一預算不可同時設定父分類與其子分類',
    ])
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('分類金額無效時警告，移除按鈕具 accessible name', async () => {
    const wrapper = mountDialog()
    budgetModel(wrapper).name = '無效預算'
    await wrapper
      .findAll('button')
      .find((button) => button.text().includes('新增分類'))
      ?.trigger('click')
    wrapper
      .findAllComponents(ElSelectStub)
      .find((select) => select.props('placeholder') === '選擇支出分類')
      ?.vm.$emit('update:modelValue', 3)
    await nextTick()

    expect(wrapper.find('button[aria-label="移除此分類預算"]').exists()).toBe(true)
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('validation-error')?.[0]).toEqual([
      '每個分類預算項目都必須填入有效的正數金額',
    ])
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('分類金額超過上限或含非法格式時警告且不送出', async () => {
    for (const bad of ['1000000000000', '1,000', '1e3', '10.005']) {
      const wrapper = mountDialog()
      budgetModel(wrapper).name = '無效預算'
      await wrapper
        .findAll('button')
        .find((button) => button.text().includes('新增分類'))
        ?.trigger('click')
      wrapper
        .findAllComponents(ElSelectStub)
        .find((select) => select.props('placeholder') === '選擇支出分類')
        ?.vm.$emit('update:modelValue', 3)
      wrapper
        .findAllComponents(ElInputStub)
        .find((input) => input.props('placeholder') === '金額上限')
        ?.vm.$emit('update:modelValue', bad)
      await nextTick()
      await wrapper.get('[data-test="confirm"]').trigger('click')

      expect(wrapper.emitted('validation-error')).toBeDefined()
      expect(wrapper.emitted('submit')).toBeUndefined()
    }
  })

  it('編輯時空總上限送 null，供後端清除既有值', async () => {
    const budget = createFinanceBudget({ total_limit_amount: null, items: [] })
    const wrapper = mountDialog(budget)
    const model = budgetModel(wrapper)
    model.name = '無上限預算'
    model.total_limit_amount = ''

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        name: '無上限預算',
        total_limit_amount: null,
      }),
      budget.id,
    ])
  })

  it('名稱 100 字上限（對齊後端 budget_schema）', () => {
    expectMaxLengthRule(mountDialog(), 'name', 100)
  })
})
