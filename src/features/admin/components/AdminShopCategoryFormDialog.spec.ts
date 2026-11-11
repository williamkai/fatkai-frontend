import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type PropType } from 'vue'
import Schema, { type Rules, type ValidateError } from 'async-validator'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElFormItem, ElInput, ElInputNumber, ElSwitch } from 'element-plus'
import type { ProductCategoryFormValue } from '../types'
import AdminShopCategoryFormDialog from './AdminShopCategoryFormDialog.vue'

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

// 沿用 AdminFoodMetaFormDialog.spec.ts 的表單替身與 async-validator，驗證來源傳入的真實規則。
const FormStub = defineComponent({
  name: 'ElForm',
  props: {
    model: { type: Object as PropType<ProductCategoryFormValue>, required: true },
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
  props: Partial<InstanceType<typeof AdminShopCategoryFormDialog>['$props']> = {},
): ReturnType<typeof mount> {
  return mount(AdminShopCategoryFormDialog, {
    props: { modelValue: true, ...props },
    global: {
      components: { ElFormItem, ElInput, ElInputNumber, ElSwitch },
      stubs: {
        BaseFormDialog: DialogStub,
        ElForm: FormStub,
        ElFormItem: { template: '<label><slot /></label>' },
      },
    },
  })
}

const NAME_INPUT = 'input[placeholder="例如：冷凍食品"]'
const editData: ProductCategoryFormValue = { name: '冷凍食品', sort_order: 5, is_active: false }

async function confirm(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.get('[data-test="confirm"]').trigger('click')
  await flushPromises()
}

enableAutoUnmount(afterEach)

describe('AdminShopCategoryFormDialog', () => {
  it.each(['', '   '])('名稱空白「%s」顯示必填錯誤，不送出', async (name: string) => {
    const wrapper = mountDialog()
    expect(wrapper.text()).toContain('新增商品分類')
    await wrapper.get(NAME_INPUT).setValue(name)
    await confirm(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('請輸入分類名稱'))
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('送出去除前後空白的獨立快照；loading 時即使收到 confirm 也不重複 emit', async () => {
    const wrapper = mountDialog()
    await wrapper.get(NAME_INPUT).setValue('  五金材料 ')
    wrapper.getComponent(ElInputNumber).vm.$emit('update:modelValue', 8)
    wrapper.getComponent(ElSwitch).vm.$emit('update:modelValue', false)
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toEqual([
      [{ name: '五金材料', sort_order: 8, is_active: false }],
    ])
    await wrapper.get(NAME_INPUT).setValue('改掉')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ name: '五金材料' })
    await wrapper.setProps({ loading: true })
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.getComponent(DialogStub).props('loading')).toBe(true)
  })

  it('編輯帶入既有資料；重開新增清除舊值，取消向外同步', async () => {
    const wrapper = mountDialog({ modelValue: false })
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.setProps({ modelValue: true, editData })
    expect(wrapper.text()).toContain('編輯商品分類')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('儲存變更')
    expect(wrapper.getComponent(FormStub).props('model')).toEqual(editData)
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editData: null })
    expect(wrapper.get<HTMLInputElement>(NAME_INPUT).element.value).toBe('')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('確認新增')
  })
})
