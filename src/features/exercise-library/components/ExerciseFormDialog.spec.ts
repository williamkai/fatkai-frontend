import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import Schema, { type Rules } from 'async-validator'
import { describe, expect, it } from 'vitest'
import type { ExerciseItem } from '../types'
import { createExercise } from '../test/fixtures'
import ExerciseFormDialog from './ExerciseFormDialog.vue'

const BaseFormDialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: {
    confirmText: { type: String, required: true },
    loading: { type: Boolean, required: true },
    modelValue: { type: Boolean, required: true },
    title: { type: String, required: true },
  },
  emits: ['close', 'confirm', 'update:modelValue'],
  setup(_, { slots }) {
    return () => h('div', [slots.default?.(), slots['footer-left']?.()])
  },
})

const ElFormStub = defineComponent({
  name: 'ElForm',
  props: { model: { type: Object, required: true }, rules: { type: Object, required: true } },
  setup(_, { expose, slots }) {
    expose({
      validate: (callback: (valid: boolean) => void): void => callback(true),
    })
    return () => h('form', slots.default?.())
  },
})

function mountDialog(editData: ExerciseItem | null = null, loading = false) {
  return mount(ExerciseFormDialog, {
    props: {
      modelValue: true,
      editData,
      loading,
    },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: ElFormStub,
        ElFormItem: true,
        ElInput: true,
        ElOption: true,
        ElSelect: true,
      },
    },
  })
}

describe('ExerciseFormDialog', () => {
  it('新增模式顯示公開資料庫提醒與新增文案', () => {
    const wrapper = mountDialog()
    const dialog = wrapper.findComponent(BaseFormDialogStub)

    expect(dialog.props('title')).toBe('新增動作')
    expect(dialog.props('confirmText')).toBe('確認新增')
    expect(wrapper.text()).toContain('公開資料庫')
    expect(wrapper.text()).toContain('新增模式')
  })

  it('編輯模式 hydrate nullable 欄位並顯示編輯文案', async () => {
    const wrapper = mountDialog(
      createExercise({
        name: '深蹲',
        part: null,
        exercise_type: null,
        description: null,
      }),
    )
    const dialog = wrapper.findComponent(BaseFormDialogStub)

    expect(dialog.props('title')).toBe('編輯動作')
    expect(dialog.props('confirmText')).toBe('儲存變更')
    expect(wrapper.text()).not.toContain('新增後將進入')
    expect(wrapper.text()).toContain('編輯模式')

    dialog.vm.$emit('confirm')
    await flushPromises()
    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          name: '深蹲',
          part: '',
          exercise_type: '',
          description: '',
        },
        null,
      ],
    ])
  })

  it('驗證成功後 emit 完整表單，loading 時忽略重複確認', async () => {
    const wrapper = mountDialog()
    wrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()
    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          name: '',
          part: '',
          exercise_type: '',
          description: '',
        },
        null,
      ],
    ])

    const loadingWrapper = mountDialog(null, true)
    loadingWrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()
    expect(loadingWrapper.emitted('submit')).toBeUndefined()
  })
})

describe('ExerciseFormDialog：輸入契約', () => {
  it('超長名稱不能通過表單驗證', async () => {
    const wrapper = mountDialog(createExercise({ name: '名'.repeat(101) }))
    const form = wrapper.findComponent(ElFormStub)
    await expect(
      new Schema(form.props('rules') as Rules).validate(form.props('model')),
    ).rejects.toMatchObject({
      fields: { name: expect.any(Array) },
    })
    wrapper.unmount()
  })
})
