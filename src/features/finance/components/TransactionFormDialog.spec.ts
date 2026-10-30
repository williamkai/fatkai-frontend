import { enableAutoUnmount, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nowTpeHm, todayTpeYmd } from '@/core/utils/date'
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

enableAutoUnmount(afterEach)
afterEach((): void => {
  vi.useRealTimers()
})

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
  validateResult = true,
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
        ElForm: createElFormStub(validateResult),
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

  it('編輯時沒改時間就不送 transaction_at（保留含秒精度），改了才送', async () => {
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

  it('編輯時改了欄位但取消，再次開啟同一筆會還原成原始資料，不殘留未送出的修改', async () => {
    const transaction = createFinanceTransaction({ amount: '100' as never })
    const wrapper = mountDialog(transaction)
    const model = formModel(wrapper)
    model.amount = '999'

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })

    expect(formModel(wrapper).amount).toBe(String(transaction.amount))
  })

  it('分類 id 不在目前分類選項（例如已被刪除）時驗證失敗，不能送出', async () => {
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

  it('送出中整個表單停用，避免送出後欄位仍可修改；結束後恢復', async () => {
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

  it('商家 300、描述 1000、備註 1000 字上限（對齊後端 transaction_schema）', () => {
    const wrapper = mountDialog()

    expectMaxLengthRule(wrapper, 'merchant', 300)
    expectMaxLengthRule(wrapper, 'description', 1000)
    expectMaxLengthRule(wrapper, 'note', 1000)
  })
})

describe('TransactionFormDialog 的轉帳、日期與驗證互動', () => {
  beforeEach(() => {
    mocks.amountHidden = false
    mocks.toggleAmountHidden.mockReset()
  })

  async function selectType(wrapper: ReturnType<typeof mount>, label: string): Promise<void> {
    const button = wrapper.findAll('button').find((item) => item.text().trim() === label)
    if (!button) throw new Error(`Missing transaction type: ${label}`)
    await button.trigger('click')
  }

  function validateField(
    wrapper: ReturnType<typeof mount>,
    field: string,
    value: unknown,
  ): Array<string | Error | undefined> {
    const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
    const ruleList = rules[field]
    const errors: Array<string | Error | undefined> = []
    for (const rule of Array.isArray(ruleList) ? ruleList : [ruleList]) {
      if (typeof rule?.validator !== 'function') continue
      rule.validator({}, value, (error?: string | Error): void => void errors.push(error), {}, {})
    }
    return errors
  }

  it('切換轉帳會清空分類與轉入帳戶，選單排除來源並送出轉帳 payload', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.account_id = 1
    model.category_id = 3
    model.transfer_account_id = 2
    await selectType(wrapper, '轉帳')
    expect(model.category_id).toBeNull()
    expect(model.transfer_account_id).toBeNull()
    expect(wrapper.find('[data-prop="category_id"]').exists()).toBe(false)
    expect(wrapper.find('[data-prop="transfer_account_id"] [data-value="1"]').exists()).toBe(false)
    expect(
      wrapper
        .get('[data-prop="transfer_account_id"] [data-test="option"]')
        .attributes('data-value'),
    ).toBe('2')
    wrapper
      .get('[data-prop="transfer_account_id"]')
      .getComponent(ElSelectStub)
      .vm.$emit('update:modelValue', 2)
    await wrapper.get('[data-prop="amount"] input').setValue(' 10.25 ')
    model.transaction_at = '2026-07-25T00:05'
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      transaction_type: 'transfer',
      account_id: 1,
      transfer_account_id: 2,
      category_id: null,
      amount: '10.25',
      transaction_at: '2026-07-24T16:05:00.000Z',
    })
  })

  it('切換收入與調整顯示對應分類；點目前類型不清空已選分類', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    await selectType(wrapper, '收入')
    expect(wrapper.get('[data-prop="category_id"] [data-test="option"]').text()).toBe('薪資')
    model.category_id = 4
    await selectType(wrapper, '收入')
    expect(model.category_id).toBe(4)
    expect(validateField(wrapper, 'category_id', 4)).toEqual([undefined])
    expect(validateField(wrapper, 'transfer_account_id', null)).toEqual([undefined])
    await selectType(wrapper, '調整增加')
    expect(wrapper.find('[data-prop="category_id"]').exists()).toBe(false)
    expect(validateField(wrapper, 'category_id', null)).toEqual([undefined])
    await selectType(wrapper, '調整減少')
    expect(formModel(wrapper).transaction_type).toBe('adjustment_sub')
  })

  it('日期與時間選擇器雙向更新並清空，畫面顯示提示與 validation 訊息', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.transaction_at = '2026-07-25T12:30'
    const date = wrapper.findAllComponents({ name: 'ElPicker' })[0]
    const time = wrapper.findAllComponents({ name: 'ElPicker' })[1]
    if (!date || !time) throw new Error('Missing date/time picker')
    date.vm.$emit('update:modelValue', '2026-07-26')
    await wrapper.vm.$nextTick()
    expect(model.transaction_at).toBe('2026-07-26T12:30')
    time.vm.$emit('update:modelValue', '23:59')
    await wrapper.vm.$nextTick()
    expect(model.transaction_at).toBe('2026-07-26T23:59')
    expect(validateField(wrapper, 'transaction_at', model.transaction_at)).toEqual([undefined])
    date.vm.$emit('update:modelValue', null)
    await wrapper.vm.$nextTick()
    expect(model.transaction_at).toBe('')
    expect(wrapper.text()).toContain('選擇日期')
    expect(wrapper.text()).toContain('選擇時間')
    expect(String(validateField(wrapper, 'transaction_at', '')[0])).toContain('請選擇交易日與時間')
    expect(String(validateField(wrapper, 'transaction_at', '2026-07-25')[0])).toContain(
      '請選擇交易日與時間',
    )
    expect(String(validateField(wrapper, 'transaction_at', 'T12:00')[0])).toContain(
      '請選擇交易日與時間',
    )
    date.vm.$emit('update:modelValue', '2026-07-27')
    await wrapper.vm.$nextTick()
    expect(model.transaction_at).toBe(`2026-07-27T${nowTpeHm()}`)
    time.vm.$emit('update:modelValue', null)
    await wrapper.vm.$nextTick()
    expect(model.transaction_at).toBe('')
  })

  it('金額與帳戶 validator 拒絕空值、零、負值及非法金額，接受最小正金額', () => {
    const wrapper = mountDialog()
    for (const amount of ['', '0', '-1', '1,000', '0.001', 'NaN']) {
      expect(validateField(wrapper, 'amount', amount)[0]).toBeInstanceOf(Error)
    }
    expect(validateField(wrapper, 'amount', '0.01')).toEqual([undefined])
    for (const account of [null, 0, undefined, ''])
      expect(validateField(wrapper, 'account_id', account)[0]).toBeInstanceOf(Error)
    expect(validateField(wrapper, 'account_id', -5)).toEqual([undefined])
  })

  it('表單驗證失敗與 loading 時不 emit，恢復後可提交', async () => {
    const invalid = mountDialog(null, [createFinanceAccount()], false)
    await invalid.get('[data-test="confirm"]').trigger('click')
    expect(invalid.emitted('submit')).toBeUndefined()
    const wrapper = mountDialog(null, [createFinanceAccount()])
    const dialog = wrapper.getComponent({ name: 'BaseFormDialog' })
    await wrapper.setProps({ loading: true })
    dialog.vm.$emit('confirm')
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.setProps({ loading: false })
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('新增關閉重設金額、預選帳戶與選填區，emit 關閉事件', async () => {
    const wrapper = mountDialog(null, [createFinanceAccount()])
    const model = formModel(wrapper)
    await wrapper
      .get('button[aria-controls="finance-transaction-optional-fields"]')
      .trigger('click')
    model.amount = '999'
    model.note = '未送出'
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(model).toMatchObject({
      amount: '0',
      account_id: 1,
      note: '',
      transaction_type: 'expense',
    })
    expect(model.transaction_at).toMatch(new RegExp(`^${todayTpeYmd()}T`))
    expect(wrapper.get('#finance-transaction-optional-fields').isVisible()).toBe(false)
  })

  it('編輯關閉後選填區依原資料恢復；切回新增時重新 hydrate 預設值', async () => {
    const wrapper = mountDialog(
      createFinanceTransaction({ merchant: null, description: null, note: null }),
      [createFinanceAccount()],
    )
    await wrapper
      .get('button[aria-controls="finance-transaction-optional-fields"]')
      .trigger('click')
    expect(wrapper.get('#finance-transaction-optional-fields').isVisible()).toBe(true)
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.get('#finance-transaction-optional-fields').attributes('style')).toContain(
      'display: none',
    )
    expect(wrapper.get('button[aria-controls]').attributes('aria-expanded')).toBe('false')
    await wrapper.setProps({ editData: null })
    expect(formModel(wrapper)).toMatchObject({
      amount: '0',
      account_id: 1,
      category_id: null,
      transfer_account_id: null,
    })
  })

  it('新增時帳戶晚到才自動預選，不覆蓋使用者已選的帳戶', async () => {
    const wrapper = mountDialog(null, [])
    expect(formModel(wrapper).account_id).toBe(0)
    await wrapper.setProps({ accounts: [createFinanceAccount({ id: 8 })] })
    expect(formModel(wrapper).account_id).toBe(8)
    await wrapper.setProps({ accounts: [createFinanceAccount({ id: 9 })] })
    expect(formModel(wrapper).account_id).toBe(8)
  })

  it('編輯轉帳不重複加入已有目標，送出時省略空分類與不可變欄位', async () => {
    const wrapper = mountDialog(
      createFinanceTransaction({
        transaction_type: 'transfer',
        category_id: null,
        category: null,
        transfer_account_id: 2,
        transfer_account: { id: 2, name: '儲蓄帳戶', account_type: 'bank', currency: 'TWD' },
      }),
    )
    expect(wrapper.findAll('[data-prop="transfer_account_id"] [data-test="option"]')).toHaveLength(
      1,
    )
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { amount: '120', merchant: '午餐店', description: '', note: '' },
      9,
    ])
  })
})
