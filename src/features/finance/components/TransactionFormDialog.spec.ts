import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FormRules } from 'element-plus'
import type { CreateTransactionData } from '../types'
import {
  createFinanceAccount,
  createFinanceCategory,
  createFinanceTransaction,
} from '../test/fixtures'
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
import TransactionFormDialog from './TransactionFormDialog.vue'
import { expectMaxLengthRule } from '../test/maxLengthAssert'

const mocks = vi.hoisted(() => ({
  amountHidden: false,
  toggleAmountHidden: vi.fn(),
}))

vi.mock('../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: ref(mocks.amountHidden),
    maskAmount: (value: string): string => (mocks.amountHidden ? '****' : value),
    toggleAmountHidden: mocks.toggleAmountHidden,
  }),
}))

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom' },
    pickerPopperOptions: { value: {} },
  }),
}))

function mountDialog(
  editData: ReturnType<typeof createFinanceTransaction> | null = null,
  accounts = [createFinanceAccount(), createFinanceAccount({ id: 2, name: '儲蓄帳戶' })],
): ReturnType<typeof mount> {
  const income = createFinanceCategory({ id: 4, category_type: 'income', name: '薪資' })
  const expense = createFinanceCategory({ id: 3, category_type: 'expense', name: '餐飲' })
  return mount(TransactionFormDialog, {
    props: {
      modelValue: true,
      editData,
      accounts,
      incomeCategories: [income],
      expenseCategories: [expense],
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
        ElTimePicker: ElPickerStub,
        'i-ep-arrow-down': true,
        'i-ep-calendar': true,
        'i-ep-clock': true,
        'i-ep-hide': true,
        'i-ep-view': true,
      },
    },
  })
}

function formModel(wrapper: ReturnType<typeof mount>): CreateTransactionData {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as CreateTransactionData
}

describe('TransactionFormDialog', () => {
  beforeEach(() => {
    mocks.amountHidden = false
    mocks.toggleAmountHidden.mockReset()
  })

  it('只有一個可記帳帳戶時自動預選，日期時間與餘額操作具 accessible name', () => {
    const wrapper = mountDialog(null, [createFinanceAccount({ current_balance: 1234 })])

    expect(formModel(wrapper).account_id).toBe(1)
    expect(wrapper.find('[aria-label="交易日期"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="交易時間"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="隱藏帳戶餘額"]').exists()).toBe(true)
  })

  it('轉帳規則拒絕空白或同帳戶目標，接受不同帳戶', async () => {
    const wrapper = mountDialog()
    const transferButton = wrapper
      .findAll('button')
      .find((button) => button.text().trim() === '轉帳')
    await transferButton?.trigger('click')
    const model = formModel(wrapper)
    model.account_id = 1
    const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
    const transferRules = rules.transfer_account_id
    const transferRule = Array.isArray(transferRules) ? transferRules[0] : transferRules
    const validator = transferRule?.validator
    if (typeof validator !== 'function') throw new Error('Transfer validator is missing')
    const errors: Array<string | Error | undefined> = []

    validator({}, null, (error?: string | Error): void => void errors.push(error), {}, {})
    validator({}, 1, (error?: string | Error): void => void errors.push(error), {}, {})
    validator({}, 2, (error?: string | Error): void => void errors.push(error), {}, {})

    expect(String(errors[0])).toContain('不同的轉入帳戶')
    expect(String(errors[1])).toContain('不同的轉入帳戶')
    expect(errors[2]).toBeUndefined()
  })

  it('新增支出送出 trim 後金額與 UTC ISO', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.account_id = 1
    model.transaction_type = 'expense'
    model.amount = ' 120 '
    model.transaction_at = '2026-07-25T12:30'
    model.category_id = 3

    await wrapper.get('[data-test="confirm"]').trigger('click')

    const payload = wrapper.emitted('submit')?.[0]?.[0] as CreateTransactionData
    expect(payload.amount).toBe('120')
    expect(payload.transaction_at).toMatch(/^2026-07-25T\d{2}:30:00\.000Z$/)
    expect(payload.category_id).toBe(3)
  })

  it('編輯只送允許修改欄位並保留既有選填區展開狀態', async () => {
    const transaction = createFinanceTransaction({ note: '保留備註' })
    const wrapper = mountDialog(transaction)
    const model = formModel(wrapper)
    model.amount = '150'
    model.merchant = '晚餐店'

    expect(
      wrapper
        .get('button[aria-controls="finance-transaction-optional-fields"]')
        .attributes('aria-expanded'),
    ).toBe('true')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toEqual(
      expect.objectContaining({
        amount: '150',
        merchant: '晚餐店',
        description: '',
        note: '保留備註',
        category_id: 3,
      }),
    )
    expect(wrapper.emitted('submit')?.[0]?.[1]).toBe(transaction.id)
  })

  it('L-084：編輯時沒改時間就不送 transaction_at（保留含秒精度），改了才送', async () => {
    const transaction = createFinanceTransaction({ transaction_at: '2026-07-25T04:30:45.123Z' })
    const wrapper = mountDialog(transaction)
    const model = formModel(wrapper)
    model.merchant = '改店名'
    await wrapper.get('[data-test="confirm"]').trigger('click')

    const unchanged = wrapper.emitted('submit')?.[0]?.[0] as Record<string, unknown>
    expect(unchanged).not.toHaveProperty('transaction_at')

    model.transaction_at = '2026-07-26T12:30'
    await wrapper.get('[data-test="confirm"]').trigger('click')
    const changed = wrapper.emitted('submit')?.[1]?.[0] as Record<string, unknown>
    expect(changed.transaction_at).toMatch(/^2026-07-26T\d{2}:30:00\.000Z$/)
  })

  it('L-014：編輯時改了欄位但取消，再次開啟同一筆會還原成原始資料，不殘留未送出的修改', async () => {
    const transaction = createFinanceTransaction({ amount: '100' as never })
    const wrapper = mountDialog(transaction)
    const model = formModel(wrapper)
    model.amount = '999'

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })

    expect(formModel(wrapper).amount).toBe(String(transaction.amount))
  })

  it('L-016：分類 id 不在目前分類選項（例如已被刪除）時驗證失敗，不能送出', async () => {
    const wrapper = mountDialog()
    const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
    const categoryRules = rules.category_id
    const rule = Array.isArray(categoryRules) ? categoryRules[0] : categoryRules
    const validator = rule?.validator
    if (typeof validator !== 'function') throw new Error('Category validator is missing')
    formModel(wrapper).transaction_type = 'expense'
    const errors: Array<string | Error | undefined> = []

    validator({}, 99999, (error?: string | Error): void => void errors.push(error), {}, {})
    validator({}, null, (error?: string | Error): void => void errors.push(error), {}, {})

    expect(String(errors[0])).toContain('請選擇分類')
    expect(String(errors[1])).toContain('請選擇分類')
  })

  it('L-015：送出中整個表單停用，避免送出後欄位仍可修改；結束後恢復', async () => {
    const wrapper = mountDialog()
    expect(wrapper.getComponent({ name: 'ElForm' }).attributes('disabled')).not.toBe('true')

    await wrapper.setProps({ loading: true })
    expect(wrapper.getComponent({ name: 'ElForm' }).attributes('disabled')).toBe('true')

    await wrapper.setProps({ loading: false })
    expect(wrapper.getComponent({ name: 'ElForm' }).attributes('disabled')).not.toBe('true')
  })

  it('編輯已封存帳戶的交易時顯示帳戶名稱而不是數字 id', () => {
    const transaction = createFinanceTransaction({
      account_id: 99,
      account: {
        id: 99,
        name: '已封存帳戶',
        account_type: 'bank',
        currency: 'TWD',
      },
    })
    const wrapper = mountDialog(transaction, [createFinanceAccount()])

    expect(formModel(wrapper).account_id).toBe(99)
    expect(
      wrapper.get('[data-prop="account_id"] [data-test="select"]').attributes('data-disabled'),
    ).toBe('true')
    expect(wrapper.get('[data-test="option"][data-value="99"]').attributes('data-label')).toBe(
      '已封存帳戶 (TWD)',
    )
  })

  it('編輯轉帳至已封存帳戶的交易時顯示轉入帳戶名稱', () => {
    const transaction = createFinanceTransaction({
      transaction_type: 'transfer',
      transfer_account_id: 98,
      transfer_account: {
        id: 98,
        name: '已封存目標帳戶',
        account_type: 'bank',
        currency: 'TWD',
      },
    })
    const wrapper = mountDialog(transaction, [createFinanceAccount()])

    expect(formModel(wrapper).transaction_type).toBe('transfer')
    expect(
      wrapper
        .get('[data-prop="transfer_account_id"] [data-test="select"]')
        .attributes('data-disabled'),
    ).toBe('true')
    expect(
      wrapper
        .get('[data-prop="transfer_account_id"] [data-test="option"][data-value="98"]')
        .attributes('data-label'),
    ).toBe('已封存目標帳戶 (TWD)')
  })

  it('編輯模式鎖住交易類型（後端建立後不可修改），點其他類型不會改掉類型與分類', async () => {
    const transaction = createFinanceTransaction()
    const wrapper = mountDialog(transaction)
    const model = formModel(wrapper)
    const incomeButton = wrapper.findAll('button').find((b) => b.text() === '收入')
    if (!incomeButton) throw new Error('找不到「收入」按鈕')

    expect(incomeButton.attributes('disabled')).toBeDefined()
    await incomeButton.trigger('click')

    expect(model.transaction_type).toBe(transaction.transaction_type)
    expect(model.category_id).toBe(transaction.category_id)
  })

  it('隱藏餘額按鈕不洩漏數字並切換 privacy', async () => {
    mocks.amountHidden = true
    const wrapper = mountDialog(null, [createFinanceAccount({ current_balance: 5000 })])
    const toggle = wrapper.get('button[aria-label="顯示帳戶餘額"]')

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('5,000')
    await toggle.trigger('click')
    expect(mocks.toggleAmountHidden).toHaveBeenCalledTimes(1)
  })

  it('C-X03-1：商家 300、描述 1000、備註 1000 字上限（對齊後端 transaction_schema）', () => {
    const wrapper = mountDialog()

    expectMaxLengthRule(wrapper, 'merchant', 300)
    expectMaxLengthRule(wrapper, 'description', 1000)
    expectMaxLengthRule(wrapper, 'note', 1000)
  })
})
