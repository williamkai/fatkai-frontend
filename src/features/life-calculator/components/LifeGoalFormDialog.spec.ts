import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createLifeCalculatorPerson, createLifeGoal } from '../test/fixtures'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputNumberStub,
  ElInputStub,
  ElOptionStub,
  ElPickerStub,
  ElRadioGroupStub,
  ElRadioStub,
  ElSelectStub,
  ElSwitchStub,
} from '../test/componentStubs'
import LifeGoalFormDialog from './LifeGoalFormDialog.vue'

interface GoalFormState {
  title: string
  person_id: number | null
  target_date: string | null
  status: 'not_started' | 'in_progress' | 'done'
  note: string
  isQuantified: boolean
  target_quantity: number | null
  current_quantity: number | null
  quantity_unit: string
  quantity_step: number | null
}

function mountDialog(
  options: {
    editItem?: ReturnType<typeof createLifeGoal> | null
    people?: ReturnType<typeof createLifeCalculatorPerson>[]
    loading?: boolean
    validateResult?: boolean
  } = {},
): ReturnType<typeof mount> {
  return mount(LifeGoalFormDialog, {
    props: {
      modelValue: true,
      editItem: options.editItem ?? null,
      people: options.people ?? [createLifeCalculatorPerson()],
      loading: options.loading,
    },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: createElFormStub(options.validateResult ?? true),
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
        ElInputNumber: ElInputNumberStub,
        ElDatePicker: ElPickerStub,
        ElRadioGroup: ElRadioGroupStub,
        ElRadio: ElRadioStub,
        ElSelect: ElSelectStub,
        ElOption: ElOptionStub,
        ElSwitch: ElSwitchStub,
      },
    },
  })
}

function formModel(wrapper: ReturnType<typeof mount>): GoalFormState {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as GoalFormState
}

describe('LifeGoalFormDialog', () => {
  it('新增模式：非量化目標送出時量化欄位皆為 null、備註空字串轉 null', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.title = '學會彈鋼琴'

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        title: '學會彈鋼琴',
        person_id: null,
        target_date: null,
        status: 'not_started',
        note: null,
        target_quantity: null,
        current_quantity: null,
        quantity_unit: null,
        quantity_step: null,
      },
    ])
  })

  it('編輯模式：帶入既有量化目標資料，isQuantified 依 target_quantity 是否為 null 推導', async () => {
    const goal = createLifeGoal({
      id: 9,
      title: '背 10000 個單字',
      target_quantity: 10000,
      current_quantity: 500,
      quantity_unit: '單字',
      quantity_step: 20,
    })
    const wrapper = mountDialog({ editItem: goal })
    const model = formModel(wrapper)

    expect(model.isQuantified).toBe(true)
    expect(model.target_quantity).toBe(10000)

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        title: '背 10000 個單字',
        target_quantity: 10000,
        current_quantity: 500,
        quantity_unit: '單字',
        quantity_step: 20,
      }),
      9,
    ])
  })

  it('開啟量化開關並填入目標數量，current_quantity/quantity_step 未填時套用預設值', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.title = '跑步累積里程'

    await wrapper.get('[data-test="switch"]').trigger('click')
    expect(model.isQuantified).toBe(true)
    model.target_quantity = 500

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        target_quantity: 500,
        current_quantity: 0,
        quantity_unit: null,
        quantity_step: 1,
      }),
    ])
  })

  it('開啟量化開關但未填目標數量時，送出仍視為非量化目標（quantity 相關欄位皆為 null）', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.title = '沒有設定總量的目標'

    await wrapper.get('[data-test="switch"]').trigger('click')
    expect(model.isQuantified).toBe(true)
    expect(model.target_quantity).toBeNull()

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({
        target_quantity: null,
        current_quantity: null,
        quantity_unit: null,
        quantity_step: null,
      }),
    ])
  })

  it('可綁定追蹤對象並選擇目標狀態', async () => {
    const person = createLifeCalculatorPerson({ id: 3, relation_label: '媽媽' })
    const wrapper = mountDialog({ people: [person] })
    const model = formModel(wrapper)
    model.title = '陪媽媽旅行'

    wrapper.getComponent(ElSelectStub).vm.$emit('update:modelValue', 3)
    await wrapper.get('[data-test="radio-option"][data-value="done"]').trigger('click')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      expect.objectContaining({ person_id: 3, status: 'done' }),
    ])
  })

  it('表單驗證失敗時不送出', async () => {
    const wrapper = mountDialog({ validateResult: false })
    const model = formModel(wrapper)
    model.title = '任何標題'

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('loading 中時確認按鈕停用', () => {
    const wrapper = mountDialog({ loading: true })

    expect(wrapper.get('[data-test="confirm"]').attributes('disabled')).toBeDefined()
  })

  it('新增模式關閉對話框時重置表單；編輯模式關閉時保留原資料不重置', async () => {
    const createWrapper = mountDialog()
    const createModel = formModel(createWrapper)
    createModel.title = '暫存標題'
    await createWrapper.get('[data-test="close"]').trigger('click')
    expect(formModel(createWrapper).title).toBe('')

    const goal = createLifeGoal({ title: '原本的標題' })
    const editWrapper = mountDialog({ editItem: goal })
    const editModel = formModel(editWrapper)
    editModel.title = '修改中的標題'
    await editWrapper.get('[data-test="close"]').trigger('click')
    expect(formModel(editWrapper).title).toBe('修改中的標題')
  })
  it('量化欄位限制整數精度與 int32 上限', () => {
    const wrapper = mountDialog({
      editItem: createLifeGoal({ target_quantity: 100, current_quantity: 5, quantity_step: 1 }),
    })
    const inputs = wrapper.findAllComponents(ElInputNumberStub)
    expect(inputs).toHaveLength(3)
    for (const input of inputs) {
      expect(input.attributes('precision')).toBe('0')
      expect(input.props('max')).toBe(2_147_483_647)
    }
  })
})
