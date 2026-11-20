import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type PropType } from 'vue'
import Schema, { type Rules, type ValidateError } from 'async-validator'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElSwitch,
  ElRadioGroup,
  ElRadio,
  ElSelect,
  ElOption,
} from 'element-plus'
import type { ShippingMethodFormValue } from '../types'
import AdminShopShippingMethodFormDialog from './AdminShopShippingMethodFormDialog.vue'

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
    model: { type: Object as PropType<ShippingMethodFormValue>, required: true },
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
  props: Partial<InstanceType<typeof AdminShopShippingMethodFormDialog>['$props']> = {},
): ReturnType<typeof mount> {
  return mount(AdminShopShippingMethodFormDialog, {
    props: { modelValue: true, ...props },
    global: {
      components: {
        ElFormItem,
        ElInput,
        ElInputNumber,
        ElSwitch,
        ElRadioGroup,
        ElRadio,
        ElSelect,
        ElOption,
      },
      stubs: {
        BaseFormDialog: DialogStub,
        ElForm: FormStub,
        ElFormItem: { template: '<label><slot /></label>' },
      },
    },
  })
}

const NAME_INPUT = 'input[placeholder="例如：冷凍宅配"]'
const editData: ShippingMethodFormValue = {
  name: '冷凍宅配',
  kind: 'home_delivery',
  store_brand: null,
  fee: 150,
  free_shipping_threshold: 1200,
  sort_order: 5,
  is_active: false,
}

async function confirm(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.get('[data-test="confirm"]').trigger('click')
  await flushPromises()
}

enableAutoUnmount(afterEach)

describe('AdminShopShippingMethodFormDialog', () => {
  it.each(['', '   '])('名稱空白「%s」顯示必填錯誤，不送出', async (name: string) => {
    const wrapper = mountDialog()
    expect(wrapper.text()).toContain('新增貨運方式')
    await wrapper.get(NAME_INPUT).setValue(name)
    await confirm(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('請輸入貨運方式名稱'))
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('送出去除前後空白的獨立快照；loading 時即使收到 confirm 也不重複 emit', async () => {
    const wrapper = mountDialog()
    await wrapper.get(NAME_INPUT).setValue('  常溫宅配 ')
    wrapper.findAllComponents(ElInputNumber)[2]!.vm.$emit('update:modelValue', 8)
    wrapper.getComponent(ElSwitch).vm.$emit('update:modelValue', false)
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          name: '常溫宅配',
          kind: 'home_delivery',
          store_brand: null,
          fee: 0,
          free_shipping_threshold: null,
          sort_order: 8,
          is_active: false,
        },
      ],
    ])
    await wrapper.get(NAME_INPUT).setValue('改掉')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ name: '常溫宅配' })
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
    expect(wrapper.text()).toContain('編輯貨運方式')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('儲存變更')
    expect(wrapper.getComponent(FormStub).props('model')).toEqual(editData)
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editData: null })
    expect(wrapper.get<HTMLInputElement>(NAME_INPUT).element.value).toBe('')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('確認新增')
  })

  it('超商取貨需品牌；OK 選項與選取後都提示地圖限制，切回宅配清除品牌', async () => {
    const wrapper = mountDialog({ editData })
    expect(wrapper.findComponent(ElSelect).exists()).toBe(false)
    wrapper.getComponent(ElRadioGroup).vm.$emit('update:modelValue', 'store_pickup')
    await flushPromises()
    await confirm(wrapper)
    expect(wrapper.text()).toContain('請選擇超商品牌')
    expect(wrapper.emitted('submit')).toBeUndefined()
    const options = wrapper.findAllComponents(ElOption)
    expect(options.map((option) => option.props('label'))).toEqual([
      '7-ELEVEN',
      '全家',
      '萊爾富',
      'OK',
    ])
    expect(options[3]!.text()).toContain('顧客無法在地圖選擇 OK 門市')
    wrapper.getComponent(ElSelect).vm.$emit('update:modelValue', 'ok_mart')
    await confirm(wrapper)
    expect(wrapper.text()).toContain('超商地圖不支援 OK')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      kind: 'store_pickup',
      store_brand: 'ok_mart',
    })
    wrapper.getComponent(ElRadioGroup).vm.$emit('update:modelValue', 'home_delivery')
    await flushPromises()
    expect(wrapper.findComponent(ElSelect).exists()).toBe(false)
    expect(wrapper.getComponent(FormStub).props('model').store_brand).toBeNull()
    await confirm(wrapper)
    expect(wrapper.emitted('submit')?.[1]?.[0]).toMatchObject({
      kind: 'home_delivery',
      store_brand: null,
    })
    wrapper.getComponent(ElRadioGroup).vm.$emit('update:modelValue', 'store_pickup')
    await flushPromises()
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toHaveLength(2)
  })

  it.each(['seven_eleven', 'family_mart', 'hi_life', 'ok_mart'] as const)(
    '編輯超商取貨保留品牌 %s，表單快照不更動來源',
    async (brand) => {
      const source = { ...editData, kind: 'store_pickup' as const, store_brand: brand }
      const wrapper = mountDialog({ editData: source })
      expect(wrapper.getComponent(ElSelect).props('modelValue')).toBe(brand)
      await confirm(wrapper)
      expect(wrapper.emitted('submit')).toEqual([[source]])
      wrapper.getComponent(ElRadioGroup).vm.$emit('update:modelValue', 'home_delivery')
      await flushPromises()
      expect(source.store_brand).toBe(brand)
    },
  )

  it('清空既有免運門檻送 explicit null；門檻 0 仍保留為 0', async () => {
    const wrapper = mountDialog({ editData })
    wrapper.findAllComponents(ElInputNumber)[1]!.vm.$emit('update:modelValue', undefined)
    await confirm(wrapper)
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ free_shipping_threshold: null })
    wrapper.findAllComponents(ElInputNumber)[1]!.vm.$emit('update:modelValue', 0)
    await confirm(wrapper)
    expect(wrapper.emitted('submit')?.[1]?.[0]).toMatchObject({ free_shipping_threshold: 0 })
  })

  it.each([
    ['fee', -1, '運費須為'],
    ['fee', 10_000_000, '運費須為'],
    ['fee', 1.5, '運費須為'],
    ['fee', undefined, '運費須為'],
    ['free_shipping_threshold', -1, '免運門檻須為'],
    ['free_shipping_threshold', 10_000_000, '免運門檻須為'],
    ['free_shipping_threshold', 1.5, '免運門檻須為'],
    ['sort_order', -1, '排序須為'],
    ['sort_order', 10_000, '排序須為'],
    ['sort_order', 1.5, '排序須為'],
    ['sort_order', undefined, '排序須為'],
  ] as const)('%s 無效值 %s 顯示驗證錯誤', async (field, value, message) => {
    const wrapper = mountDialog({ editData })
    Object.assign(wrapper.getComponent(FormStub).props('model'), { [field]: value })
    await confirm(wrapper)
    expect(wrapper.text()).toContain(message)
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it.each([0, 9_999_999])('金額整數邊界 %s 可送出，排序上限 9999', async (amount: number) => {
    const wrapper = mountDialog({
      editData: { ...editData, fee: amount, free_shipping_threshold: amount, sort_order: 9999 },
    })
    await confirm(wrapper)
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      fee: amount,
      free_shipping_threshold: amount,
      sort_order: 9999,
    })
  })

  it('名稱最多 100 字，超過時阻止送出', async () => {
    const wrapper = mountDialog({ editData: { ...editData, name: '字'.repeat(100) } })
    expect(wrapper.get(NAME_INPUT).attributes('maxlength')).toBe('100')
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toHaveLength(1)
    wrapper.getComponent(FormStub).props('model').name = '字'.repeat(101)
    await confirm(wrapper)
    expect(wrapper.text()).toContain('名稱最多 100 字')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })
})
