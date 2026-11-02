import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type PropType } from 'vue'
import Schema, { type Rules, type ValidateError } from 'async-validator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ElInput, ElInputNumber, ElMessage, ElSwitch } from 'element-plus'
import { MAX_IMAGE_SIZE_BYTES } from '@/core/utils/imageUpload'
import type { MenuItemFormValue } from '../types'
import { emptyMenuItemForm } from '../utils/menuItemForm'
import AdminMenuItemFormDialog from './AdminMenuItemFormDialog.vue'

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

// 沿用 admin 表單 spec 的替身與 async-validator，驗證元件傳入的真實規則。
const FormStub = defineComponent({
  name: 'ElForm',
  props: {
    model: { type: Object as PropType<MenuItemFormValue>, required: true },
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

const ImagePickStub = defineComponent({
  name: 'BaseImagePickField',
  props: {
    modelValue: { type: Object as PropType<File | null>, default: null },
    disabled: Boolean,
  },
  emits: ['select', 'update:modelValue'],
  setup() {
    return () => h('div')
  },
})

function mountDialog(editData: MenuItemFormValue | null = null): ReturnType<typeof mount> {
  return mount(AdminMenuItemFormDialog, {
    props: { modelValue: true, editData },
    global: {
      components: { ElInput, ElInputNumber, ElSwitch },
      stubs: {
        BaseFormDialog: DialogStub,
        ElForm: FormStub,
        ElFormItem: { template: '<label><slot /></label>' },
        BaseImagePickField: ImagePickStub,
      },
    },
  })
}

const valid: MenuItemFormValue = {
  name: '雞腿便當',
  description: '',
  price: 120,
  calories: 750.5,
  protein: 35.25,
  fat: 20,
  carbohydrates: 90.1,
  sodium: 1200,
  is_active: true,
}

enableAutoUnmount(afterEach)
beforeEach(() => vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() })))
afterEach(() => vi.restoreAllMocks())

describe('AdminMenuItemFormDialog', () => {
  it('合法內容送出時 emit submit（F5）', async () => {
    const wrapper = mountDialog(valid)
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0]).toEqual([valid, null])
  })

  it.each([
    ['名稱空白', { name: '   ' }, '請輸入菜色名稱'],
    ['名稱超過 50 字', { name: '便'.repeat(51) }, '名稱最多 50 字'],
    ['價格含小數', { price: 120.5 }, '價格必須為整數'],
    ['鈉含小數', { sodium: 850.5 }, '鈉必須為整數'],
  ])('%s：擋下送出並顯示訊息（F6）', async (_label, override, message) => {
    const wrapper = mountDialog({ ...valid, ...override })
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.text()).toContain(message)
  })

  it.each([
    ['價格 0', { price: 0 }, { price: 1 }],
    ['價格 10000', { price: 10000 }, { price: 9999 }],
    ['熱量負數', { calories: -1 }, { calories: 0 }],
    ['蛋白質超過上限', { protein: 1000 }, { protein: 999.99 }],
  ])('%s：輸入框夾回契約範圍後才送出（F6）', async (_label, override, expected) => {
    const wrapper = mountDialog({ ...valid, ...override })
    await flushPromises()
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0]).toEqual([{ ...valid, ...expected }, null])
  })

  it('新增模式標題與按鈕文字', () => {
    const wrapper = mountDialog()
    expect(wrapper.text()).toContain('新增菜色')
    expect(wrapper.text()).toContain('確認新增')
  })

  it('營養素輸入框依契約精度設定（F7）', () => {
    const wrapper = mountDialog(valid)
    const precisions = wrapper
      .findAllComponents(ElInputNumber)
      .map((input) => input.props('precision'))
    // 價格、熱量、蛋白質、脂肪、碳水、鈉
    expect(precisions).toEqual([0, 1, 2, 2, 2, 0])
  })

  it('只有新增模式顯示選圖欄，合法圖片隨表單一起送出（G8）', async () => {
    const wrapper = mountDialog()
    const picker = wrapper.getComponent(ImagePickStub)
    const file = new File(['image'], 'menu.png', { type: 'image/png' })
    picker.vm.$emit('select', file)
    await wrapper.get('input').setValue('雞腿便當')
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()

    expect(picker.props('modelValue')).toBe(file)
    expect(wrapper.emitted('submit')?.[0]).toEqual([
      { ...emptyMenuItemForm(), name: '雞腿便當' },
      file,
    ])
    expect(ElMessage.warning).not.toHaveBeenCalled()
    expect(mountDialog(valid).findComponent(ImagePickStub).exists()).toBe(false)
  })

  it.each([
    ['非圖片', () => new File(['text'], 'menu.txt', { type: 'text/plain' })],
    [
      '超過 10 MB',
      () => new File([new Uint8Array(MAX_IMAGE_SIZE_BYTES + 1)], 'menu.png', { type: 'image/png' }),
    ],
  ])('%s：只提示一次，保留原本選取的圖（G4）', async (_label, makeFile) => {
    const wrapper = mountDialog()
    const picker = wrapper.getComponent(ImagePickStub)
    const original = new File(['image'], 'old.png', { type: 'image/png' })
    picker.vm.$emit('select', original)
    picker.vm.$emit('select', makeFile())
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledTimes(1)
    expect(picker.props('modelValue')).toBe(original)
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('關閉後重新開啟會清空圖片，未選圖送出 null（G10）', async () => {
    const wrapper = mountDialog()
    wrapper
      .getComponent(ImagePickStub)
      .vm.$emit('select', new File(['image'], 'menu.png', { type: 'image/png' }))
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })

    expect(wrapper.getComponent(ImagePickStub).props('modelValue')).toBeNull()
    await wrapper.get('input').setValue('雞腿便當')
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0]?.[1]).toBeNull()
  })

  it('移除待附圖片後送出 null（G10）', async () => {
    const wrapper = mountDialog()
    const picker = wrapper.getComponent(ImagePickStub)
    picker.vm.$emit('select', new File(['image'], 'menu.png', { type: 'image/png' }))
    picker.vm.$emit('update:modelValue', null)
    await wrapper.get('input').setValue('雞腿便當')
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0]?.[1]).toBeNull()
  })

  it('切換為編輯不顯示選圖，也不夾帶新增時選取的檔案', async () => {
    const wrapper = mountDialog()
    wrapper
      .getComponent(ImagePickStub)
      .vm.$emit('select', new File(['image'], 'menu.png', { type: 'image/png' }))
    await wrapper.setProps({ editData: valid })
    expect(wrapper.findComponent(ImagePickStub).exists()).toBe(false)
    await wrapper.find('[data-test="confirm"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0]).toEqual([valid, null])
  })

  it('送出中停用選圖與確認，防止重複送出', async () => {
    const wrapper = mountDialog()
    await wrapper.setProps({ loading: true })
    expect(wrapper.getComponent(ImagePickStub).props('disabled')).toBe(true)
    await wrapper.find('[data-test="confirm"]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })
})
