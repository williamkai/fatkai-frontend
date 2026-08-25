import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createLifeCalculatorPerson } from '../test/fixtures'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputNumberStub,
  ElInputStub,
  ElPickerStub,
  ElRadioGroupStub,
  ElRadioStub,
} from '../test/componentStubs'
import PersonFormDialog from './PersonFormDialog.vue'

interface PersonFormState {
  relation_label: string
  birthday: string | null
  gender: 'M' | 'F' | 'O' | null
  expected_age: number | null
}

function mountDialog(
  options: {
    editItem?: ReturnType<typeof createLifeCalculatorPerson> | null
    loading?: boolean
    validateResult?: boolean
  } = {},
): ReturnType<typeof mount> {
  return mount(PersonFormDialog, {
    props: {
      modelValue: true,
      editItem: options.editItem ?? null,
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
      },
    },
  })
}

function formModel(wrapper: ReturnType<typeof mount>): PersonFormState {
  return wrapper.getComponent({ name: 'ElForm' }).props('model') as PersonFormState
}

describe('PersonFormDialog', () => {
  it('新增模式：預設表單為空，填寫必填欄位後送出建立資料（不帶 id）', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)

    expect(model.relation_label).toBe('')
    expect(model.birthday).toBeNull()
    expect(model.gender).toBeNull()
    expect(model.expected_age).toBeNull()

    model.relation_label = '媽媽'
    model.birthday = '1965-03-10'
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        relation_label: '媽媽',
        birthday: '1965-03-10',
        gender: null,
        expected_age: null,
      },
    ])
  })

  it('編輯模式：帶入既有資料，送出時附上 id 且欄位可修改', async () => {
    const person = createLifeCalculatorPerson({
      id: 7,
      relation_label: '爸爸',
      birthday: '1960-01-01',
      gender: 'M',
      expected_age: 85,
    })
    const wrapper = mountDialog({ editItem: person })
    const model = formModel(wrapper)

    expect(model.relation_label).toBe('爸爸')
    expect(model.birthday).toBe('1960-01-01')
    expect(model.gender).toBe('M')
    expect(model.expected_age).toBe(85)

    model.relation_label = '爸爸(已退休)'
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        relation_label: '爸爸(已退休)',
        birthday: '1960-01-01',
        gender: 'M',
        expected_age: 85,
      },
      7,
    ])
  })

  it('點選性別選項會更新表單並反映在送出的資料中', async () => {
    const wrapper = mountDialog()
    const model = formModel(wrapper)
    model.relation_label = '同事'
    model.birthday = '1995-06-15'

    await wrapper.get('[data-test="radio-option"][data-value="F"]').trigger('click')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([expect.objectContaining({ gender: 'F' })])
  })

  it('表單驗證失敗時不送出', async () => {
    const wrapper = mountDialog({ validateResult: false })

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
    createModel.relation_label = '暫存內容'
    await createWrapper.get('[data-test="close"]').trigger('click')
    expect(formModel(createWrapper).relation_label).toBe('')

    const person = createLifeCalculatorPerson({ relation_label: '媽媽' })
    const editWrapper = mountDialog({ editItem: person })
    const editModel = formModel(editWrapper)
    editModel.relation_label = '媽媽(修改中)'
    await editWrapper.get('[data-test="close"]').trigger('click')
    expect(formModel(editWrapper).relation_label).toBe('媽媽(修改中)')
  })
})
