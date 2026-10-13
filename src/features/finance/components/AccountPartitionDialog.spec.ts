import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FormRules } from 'element-plus'
import { createFinanceAccount } from '../test/fixtures'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputStub,
} from '../test/componentStubs'
import AccountPartitionDialog from './AccountPartitionDialog.vue'

const mocks = vi.hoisted(() => ({
  amountHidden: false,
}))

vi.mock('../composables/useFinancePrivacy', () => ({
  useFinancePrivacy: () => ({
    amountHidden: ref(mocks.amountHidden),
    maskAmount: (value: string): string => (mocks.amountHidden ? '****' : value),
    toggleAmountHidden: vi.fn(),
  }),
}))

interface PartitionForm {
  name: string
  allocateAmount: string
  note: string
}

function mountDialog(
  parentAccount: ReturnType<typeof createFinanceAccount> | null = createFinanceAccount(),
): ReturnType<typeof mount> {
  return mount(AccountPartitionDialog, {
    props: { modelValue: true, parentAccount },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: createElFormStub(),
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
      },
    },
  })
}

describe('AccountPartitionDialog', () => {
  beforeEach(() => {
    mocks.amountHidden = false
  })

  it('顯示父帳與餘額，送出時正規化空白選填欄位', async () => {
    const parent = createFinanceAccount({ id: 7, name: '生活總帳', current_balance: 5000 })
    const wrapper = mountDialog(parent)
    const form = wrapper.getComponent({ name: 'ElForm' })
    const model = form.props('model') as PartitionForm
    model.name = '旅遊基金'
    model.allocateAmount = ' 1000 '
    model.note = ''

    expect(wrapper.get('[data-test="form-dialog"]').attributes('data-title')).toContain('生活總帳')
    expect(wrapper.text()).toContain('TWD 5,000')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { name: '旅遊基金', note: undefined, allocateAmount: '1000' },
    ])
  })

  it('撥款 validator 拒絕負數與超過父帳餘額', () => {
    const wrapper = mountDialog(createFinanceAccount({ current_balance: 1000 }))
    const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
    const allocateRules = rules.allocateAmount
    const allocateRule = Array.isArray(allocateRules) ? allocateRules[0] : allocateRules
    const validator = allocateRule?.validator
    if (typeof validator !== 'function') throw new Error('Allocate validator is missing')
    const errors: Array<string | Error | undefined> = []

    validator({}, '-1', (error?: string | Error): void => void errors.push(error), {}, {})
    validator({}, '1001', (error?: string | Error): void => void errors.push(error), {}, {})
    validator({}, '1000', (error?: string | Error): void => void errors.push(error), {}, {})

    expect(String(errors[0])).toContain('格式不正確')
    expect(String(errors[1])).toContain('不可超過')
    expect(errors[2]).toBeUndefined()
  })

  it('撥款 validator 拒絕千分位、科學記號、3 位小數與超過金額上限', () => {
    const wrapper = mountDialog(createFinanceAccount({ current_balance: 1000 }))
    const rules = wrapper.getComponent({ name: 'ElForm' }).props('rules') as FormRules
    const allocateRules = rules.allocateAmount
    const allocateRule = Array.isArray(allocateRules) ? allocateRules[0] : allocateRules
    const validator = allocateRule?.validator
    if (typeof validator !== 'function') throw new Error('Allocate validator is missing')

    for (const bad of ['1,000', '1e2', '10.005', 'Infinity', '1000000000000']) {
      let result: string | Error | undefined
      validator({}, bad, (error?: string | Error): void => void (result = error), {}, {})
      expect(String(result)).toContain('格式不正確')
    }
  })

  it('沒有父帳或 loading 時不送出', async () => {
    const withoutParent = mountDialog(null)
    withoutParent.getComponent(BaseFormDialogStub).vm.$emit('confirm')
    expect(withoutParent.emitted('submit')).toBeUndefined()

    const loading = mount(AccountPartitionDialog, {
      props: {
        modelValue: true,
        parentAccount: createFinanceAccount(),
        loading: true,
      },
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          ElForm: createElFormStub(),
          ElFormItem: ElFormItemStub,
          ElInput: ElInputStub,
        },
      },
    })
    loading.getComponent(BaseFormDialogStub).vm.$emit('confirm')
    expect(loading.emitted('submit')).toBeUndefined()
  })

  it('隱藏模式不洩漏父帳餘額', () => {
    mocks.amountHidden = true
    const wrapper = mountDialog(createFinanceAccount({ current_balance: 5000 }))

    expect(wrapper.text()).toContain('****')
    expect(wrapper.text()).not.toContain('5,000')
  })
})
