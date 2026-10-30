import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type PropType } from 'vue'
import Schema, { type Rules, type ValidateError } from 'async-validator'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch } from 'element-plus'
import type { FoodMetaFormValue } from '../types'
import AdminFoodMetaFormDialog from './AdminFoodMetaFormDialog.vue'

const DialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: { modelValue: Boolean, title: String, confirmText: String, loading: Boolean },
  emits: ['confirm', 'update:modelValue'],
  setup(props, { emit, slots }) {
    return () =>
      h('section', [
        h('h2', props.title),
        props.modelValue ? slots.default?.() : null,
        h('button', { 'data-test': 'confirm', onClick: () => emit('confirm') }, props.confirmText),
        h(
          'button',
          { 'data-test': 'close', onClick: () => emit('update:modelValue', false) },
          '取消',
        ),
      ])
  },
})

// 沿用 FoodFormDialog.spec.ts 的表單替身與 async-validator，驗證來源傳入的真實規則。
const FormStub = defineComponent({
  name: 'ElForm',
  props: {
    model: { type: Object as PropType<FoodMetaFormValue>, required: true },
    rules: { type: Object as PropType<Rules>, required: true },
  },
  setup(props, { expose, slots }) {
    const messages = ref<string[]>([])
    expose({
      validate: (callback: (valid: boolean) => void): Promise<boolean> =>
        new Schema(props.rules).validate(props.model).then(
          () => {
            messages.value = []
            callback(true)
            return true
          },
          (error: unknown) => {
            if (
              typeof error !== 'object' ||
              error === null ||
              !('errors' in error) ||
              !Array.isArray(error.errors)
            )
              throw error
            messages.value = (error.errors as ValidateError[]).map((item) => String(item.message))
            callback(false)
            return false
          },
        ),
    })
    return () => h('form', [slots.default?.(), ...messages.value.map((message) => h('p', message))])
  },
})

function mountDialog(
  props: Partial<InstanceType<typeof AdminFoodMetaFormDialog>['$props']> = {},
): ReturnType<typeof mount> {
  return mount(AdminFoodMetaFormDialog, {
    props: { modelValue: true, kind: 'vendor', ...props },
    global: {
      components: { ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch },
      stubs: {
        BaseFormDialog: DialogStub,
        ElForm: FormStub,
        ElFormItem: { template: '<label><slot /></label>' },
      },
    },
  })
}

const editData: FoodMetaFormValue = {
  code: 'family_mart',
  name: '全家',
  channel: 'convenience_store',
  sort_order: 5,
  is_active: false,
}

async function confirm(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.get('[data-test="confirm"]').trigger('click')
  await flushPromises()
}

enableAutoUnmount(afterEach)

describe('AdminFoodMetaFormDialog', () => {
  it('空白廠商表單顯示必填錯誤，不送出；選項依 props 呈現', async () => {
    const wrapper = mountDialog({ channelOptions: [{ value: 'convenience_store', label: '超商' }] })
    expect(wrapper.text()).toContain('新增廠商')
    expect(wrapper.getComponent(ElOption).props()).toMatchObject({
      value: 'convenience_store',
      label: '超商',
    })
    await confirm(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('請輸入代碼'))
    expect(wrapper.text()).toContain('請輸入廠商名稱')
    expect(wrapper.text()).toContain('請選擇通路類型')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it.each(['a', 'Upper_case', 'a'.repeat(31)])(
    '拒絕格式或長度不合法的 code：%s',
    async (code: string) => {
      const wrapper = mountDialog({ kind: 'category' })
      await wrapper.get('input[placeholder="例如：family_mart"]').setValue(code)
      await wrapper.get('input[placeholder="例如：飯糰壽司"]').setValue('飯糰')
      await confirm(wrapper)
      await vi.waitFor(() =>
        expect(wrapper.text()).toContain('小寫英文開頭，只能含小寫英數與底線，2–30 字'),
      )
      expect(wrapper.emitted('submit')).toBeUndefined()
    },
  )

  it.each(['ab', 'a'.repeat(30)])(
    '分類不需通路，接受合法 code 邊界 %s 並送出獨立快照',
    async (code: string) => {
      const wrapper = mountDialog({ kind: 'category' })
      expect(wrapper.findComponent(ElSelect).exists()).toBe(false)
      await wrapper.get('input[placeholder="例如：family_mart"]').setValue(code)
      await wrapper.get('input[placeholder="例如：飯糰壽司"]').setValue('飯糰')
      wrapper.getComponent(ElInputNumber).vm.$emit('update:modelValue', 8)
      wrapper.getComponent(ElSwitch).vm.$emit('update:modelValue', false)
      await confirm(wrapper)
      expect(wrapper.emitted('submit')).toEqual([
        [{ code, name: '飯糰', channel: '', sort_order: 8, is_active: false }],
      ])
      await wrapper.get('input[placeholder="例如：飯糰壽司"]').setValue('飲料')
      expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ name: '飯糰' })
    },
  )

  it('廠商欄位互動後送出完整 payload；loading 時即使收到 confirm 也不重複 emit', async () => {
    const wrapper = mountDialog()
    await wrapper.get('input[placeholder="例如：family_mart"]').setValue('family_mart')
    await wrapper.get('input[placeholder="例如：全家"]').setValue('全家')
    wrapper.getComponent(ElSelect).vm.$emit('update:modelValue', 'convenience_store')
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toEqual([[{ ...editData, sort_order: 0, is_active: true }]])
    await wrapper.setProps({ loading: true })
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.getComponent(DialogStub).props('loading')).toBe(true)
  })

  it('編輯 hydrate 並鎖定 code；換資料與重開新增清除舊值，取消向外同步', async () => {
    const wrapper = mountDialog({ modelValue: false })
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.setProps({ modelValue: true, editData })
    expect(wrapper.text()).toContain('編輯廠商')
    expect(wrapper.get('button').text()).toBe('儲存變更')
    expect(
      wrapper.get<HTMLInputElement>('input[placeholder="例如：family_mart"]').element.disabled,
    ).toBe(true)
    expect(wrapper.getComponent(FormStub).props('model')).toEqual(editData)
    await wrapper.setProps({ editData: { ...editData, name: '另一廠商' } })
    expect(wrapper.get<HTMLInputElement>('input[placeholder="例如：全家"]').element.value).toBe(
      '另一廠商',
    )
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editData: null, kind: 'category' })
    expect(wrapper.text()).toContain('新增分類')
    expect(wrapper.getComponent(FormStub).props('model')).toEqual({
      code: '',
      name: '',
      channel: '',
      sort_order: 0,
      is_active: true,
    })
    expect(
      wrapper.get<HTMLInputElement>('input[placeholder="例如：family_mart"]').element.disabled,
    ).toBe(false)
    await confirm(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('請輸入分類名稱'))
  })
})
