import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { GoalStatus } from '../types'
import { createFinanceAccount, createFinanceGoal } from '../test/fixtures'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputStub,
  ElOptionStub,
  ElPickerStub,
  ElSelectStub,
  SlotStub,
} from '../test/componentStubs'
import GoalFormDialog from './GoalFormDialog.vue'
import { expectMaxLengthRule } from '../test/maxLengthAssert'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom' },
    pickerPopperOptions: { value: {} },
  }),
}))

interface GoalFormState {
  name: string
  target_amount: string
  linked_account_id: number
  target_date: string
  note: string
}

function mountDialog(
  options: {
    editData?: ReturnType<typeof createFinanceGoal> | null
    accounts?: ReturnType<typeof createFinanceAccount>[]
    goals?: ReturnType<typeof createFinanceGoal>[]
    loading?: boolean
  } = {},
): ReturnType<typeof mount> {
  return mount(GoalFormDialog, {
    props: {
      modelValue: true,
      editData: options.editData ?? null,
      accounts: options.accounts ?? [createFinanceAccount()],
      goals: options.goals ?? [],
      loading: options.loading,
    },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElDatePicker: ElPickerStub,
        ElForm: createElFormStub(),
        ElFormItem: ElFormItemStub,
        ElIcon: SlotStub,
        ElInput: ElInputStub,
        ElOption: ElOptionStub,
        ElSelect: ElSelectStub,
        'i-ep-calendar': true,
      },
    },
  })
}

function formModel(wrapper: ReturnType<typeof mount>): GoalFormState {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as GoalFormState
}

describe('GoalFormDialog', () => {
  it('建立目標時正規化金額、空日期與空備註', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.name = '緊急預備金'
    model.target_amount = ' 120000 '
    model.linked_account_id = 1
    model.target_date = ''
    model.note = ''

    expect(wrapper.find('[aria-label="目標日期"]').exists()).toBe(true)
    expect(wrapper.find('[aria-hidden="true"]').exists()).toBe(true)
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: '緊急預備金',
        target_amount: '120000',
        linked_account_id: 1,
        target_date: undefined,
        note: undefined,
      },
    ])
  })

  it('帳戶已被其他未封存目標占用時顯示無可綁定提示', () => {
    const account = createFinanceAccount({ id: 1 })
    const wrapper = mountDialog({
      accounts: [account],
      goals: [createFinanceGoal({ linked_account_id: 1, status: 'active' })],
    })

    expect(wrapper.text()).toContain('目前沒有可綁定的葉子帳戶')
    const accountSelect = wrapper
      .findAllComponents(ElSelectStub)
      .find((select) => select.props('placeholder') === '選擇葉子帳戶')
    expect(accountSelect?.props('disabled')).toBe(true)
  })

  it('編輯時保留自己的綁定帳戶並送出 status 與 null 日期', async () => {
    const goal = createFinanceGoal({ id: 8, status: 'completed', target_date: null })
    const wrapper = mountDialog({
      editData: goal,
      accounts: [createFinanceAccount()],
      goals: [goal],
    })
    const model = formModel(wrapper)
    model.name = '  提高後目標  ' // L-013：送出前 trim
    model.target_amount = '150000'
    const statusSelect = wrapper
      .findAllComponents(ElSelectStub)
      .find((select) => select.props('modelValue') === 'completed')
    statusSelect?.vm.$emit('update:modelValue', 'active' satisfies GoalStatus)
    await nextTick()

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        name: '提高後目標',
        target_amount: '150000',
        linked_account_id: 1,
        target_date: null,
        status: 'active',
      }),
      8,
    ])
  })

  it('L-038：進行中的目標編輯時只能選「進行中／已封存」，沒有「已完成」選項', () => {
    const goal = createFinanceGoal({ id: 8, status: 'active' })
    const wrapper = mountDialog({
      editData: goal,
      accounts: [createFinanceAccount()],
      goals: [goal],
    })

    const values = wrapper
      .findAll('[data-test="option"]')
      .map((option) => option.attributes('data-value'))
      .filter((value) => ['active', 'completed', 'archived'].includes(value ?? ''))

    expect(values).toEqual(['active', 'archived'])
  })

  it('L-038：已完成的目標顯示「已完成（依帳戶餘額自動判定）」且不可手動選取', () => {
    const goal = createFinanceGoal({ id: 8, status: 'completed' })
    const wrapper = mountDialog({
      editData: goal,
      accounts: [createFinanceAccount()],
      goals: [goal],
    })

    const completed = wrapper
      .findAll('[data-test="option"]')
      .find((option) => option.attributes('data-value') === 'completed')

    expect(completed?.attributes('data-label')).toBe('已完成（依帳戶餘額自動判定）')
    expect(completed?.attributes('data-disabled')).toBe('true')
  })

  it('C-X03-1：名稱 100、備註 500 字上限（對齊後端 goal_schema）', () => {
    const wrapper = mountDialog()

    expectMaxLengthRule(wrapper, 'name', 100)
    expectMaxLengthRule(wrapper, 'note', 500)
  })
})
