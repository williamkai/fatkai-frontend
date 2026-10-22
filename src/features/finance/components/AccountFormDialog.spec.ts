import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { FormRules } from 'element-plus'
import { describe, expect, it } from 'vitest'
import type { CreateAccountData } from '../types'
import { createFinanceAccount } from '../test/fixtures'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputNumberStub,
  ElInputStub,
  SlotStub,
} from '../test/componentStubs'
import AccountFormDialog from './AccountFormDialog.vue'
import { expectMaxLengthRule } from '../test/maxLengthAssert'

function mountDialog(
  props: {
    modelValue: boolean
    editData?: ReturnType<typeof createFinanceAccount> | null
    loading?: boolean
  } = { modelValue: true },
): ReturnType<typeof mount> {
  return mount(AccountFormDialog, {
    props,
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: createElFormStub(),
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
        ElInputNumber: ElInputNumberStub,
        ElTag: SlotStub,
      },
    },
  })
}

function formModel(wrapper: ReturnType<typeof mount>): CreateAccountData {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as CreateAccountData
}

describe('AccountFormDialog', () => {
  it('新增信用卡時同步負債性質並只在信用卡 payload 帶 settings', async () => {
    const wrapper = mountDialog()
    const creditCardButton = wrapper
      .findAll('button')
      .find((button) => button.text().includes('信用卡'))

    await creditCardButton?.trigger('click')
    await nextTick()
    const model = formModel(wrapper)
    model.name = '日常信用卡'
    model.initial_balance = '3000'
    if (!model.credit_card_settings) throw new Error('Credit card settings were not created')
    model.credit_card_settings.credit_limit = '10000'

    expect(model.account_nature).toBe('liability')
    expect(wrapper.text()).toContain('信用卡設定')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: '日常信用卡',
        account_type: 'credit_card',
        account_nature: 'liability',
        currency: 'TWD',
        initial_balance: '3000',
        note: '',
        parent_id: null,
        credit_card_settings: {
          credit_limit: '10000',
          billing_day: null,
          payment_due_day: null,
          default_payment_account_id: null,
        },
      },
    ])
  })

  it('F-C04：初始餘額不可為負數（對齊後端 ge=0）', async () => {
    const wrapper = mountDialog()
    const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
    const rule = Array.isArray(rules.initial_balance)
      ? rules.initial_balance[0]
      : rules.initial_balance
    const validator = rule?.validator
    if (typeof validator !== 'function') throw new Error('initial_balance validator is missing')
    const errors: Array<string | Error | undefined> = []
    const collect = (error?: string | Error): void => void errors.push(error)

    validator({}, '-100', collect, {}, {})
    validator({}, '100', collect, {}, {})

    expect(errors[0]).toBeInstanceOf(Error)
    expect(errors[1]).toBeUndefined()
  })

  it('切離信用卡會移除 settings，避免非信用卡誤送設定', async () => {
    const wrapper = mountDialog()
    const buttons = wrapper.findAll('button')
    await buttons.find((button) => button.text().includes('信用卡'))?.trigger('click')
    await buttons.find((button) => button.text().includes('銀行'))?.trigger('click')
    await nextTick()

    expect(formModel(wrapper).account_nature).toBe('asset')
    expect(formModel(wrapper).credit_card_settings).toBeUndefined()
    expect(wrapper.text()).not.toContain('信用卡設定')
  })

  it('編輯模式只送出允許修改的名稱與備註', async () => {
    const account = createFinanceAccount({ id: 7, name: '原帳戶', note: '舊備註' })
    const wrapper = mountDialog({ modelValue: true, editData: account })
    const model = formModel(wrapper)

    expect(wrapper.get('[data-test="form-dialog"]').attributes('data-title')).toBe('編輯帳戶')
    expect(wrapper.text()).not.toContain('帳戶類型')
    model.name = '  新帳戶  ' // L-013：送出前 trim
    model.note = '新備註'
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([{ name: '新帳戶', note: '新備註' }, 7])
  })

  it('編輯信用卡帳戶時預填現有 settings，修改後併入更新 payload', async () => {
    const account = createFinanceAccount({
      id: 9,
      name: '信用卡帳戶',
      account_type: 'credit_card',
      account_nature: 'liability',
      credit_card_settings: {
        id: 1,
        credit_limit: 50000,
        billing_day: 5,
        payment_due_day: 20,
        default_payment_account_id: null,
      },
    })
    const wrapper = mountDialog({ modelValue: true, editData: account })
    const model = formModel(wrapper)

    expect(model.credit_card_settings).toEqual({
      credit_limit: '50000',
      billing_day: 5,
      payment_due_day: 20,
      default_payment_account_id: null,
    })
    expect(wrapper.text()).toContain('信用卡設定')

    if (!model.credit_card_settings) throw new Error('Credit card settings were not created')
    model.credit_card_settings.credit_limit = '80000'
    model.note = '調整額度'
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: '信用卡帳戶',
        note: '調整額度',
        credit_card_settings: {
          credit_limit: '80000',
          billing_day: 5,
          payment_due_day: 20,
        },
      },
      9,
    ])
  })

  it('L-082：編輯信用卡帳戶時未修改預設繳款帳戶，payload 不帶 default_payment_account_id（避免清掉伺服器值）', async () => {
    const account = createFinanceAccount({
      id: 9,
      account_type: 'credit_card',
      account_nature: 'liability',
      credit_card_settings: {
        id: 1,
        credit_limit: 50000,
        billing_day: 5,
        payment_due_day: 20,
        default_payment_account_id: 33,
      },
    })
    const wrapper = mountDialog({ modelValue: true, editData: account })
    formModel(wrapper).note = '只改備註'
    await wrapper.get('[data-test="confirm"]').trigger('click')

    const [payload] = wrapper.emitted('submit')?.[0] ?? []
    expect(payload).toEqual({
      name: account.name,
      note: '只改備註',
      credit_card_settings: { credit_limit: '50000', billing_day: 5, payment_due_day: 20 },
    })
    expect(payload).not.toHaveProperty('credit_card_settings.default_payment_account_id')
  })

  it('編輯尚未建立 settings 的信用卡帳戶時，顯示空白表單供補填', () => {
    const account = createFinanceAccount({
      id: 11,
      account_type: 'credit_card',
      account_nature: 'liability',
      credit_card_settings: null,
    })
    const wrapper = mountDialog({ modelValue: true, editData: account })
    const model = formModel(wrapper)

    expect(model.credit_card_settings).toEqual({
      credit_limit: null,
      billing_day: null,
      payment_due_day: null,
      default_payment_account_id: null,
    })
    expect(wrapper.text()).toContain('信用卡設定')
  })

  it('loading 時忽略程式化 confirm，並轉送關閉狀態', async () => {
    const wrapper = mountDialog({ modelValue: true, loading: true })

    wrapper.getComponent(BaseFormDialogStub).vm.$emit('confirm')
    await nextTick()
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('C-X03-1：名稱 100、備註 500 字上限（對齊後端 account_schema）', () => {
    const wrapper = mountDialog()

    expectMaxLengthRule(wrapper, 'name', 100)
    expectMaxLengthRule(wrapper, 'note', 500)
  })
})
