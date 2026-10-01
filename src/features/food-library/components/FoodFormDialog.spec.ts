import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { FoodItem } from '../types'
import { createFood } from '../test/fixtures'
import FoodFormDialog from './FoodFormDialog.vue'

const mocks = vi.hoisted(() => ({ warning: vi.fn() }))

vi.mock('element-plus', async (importOriginal) => ({
  ...(await importOriginal<typeof import('element-plus')>()),
  ElMessage: { warning: mocks.warning },
}))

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
  setup(_, { expose, slots }) {
    expose({
      validate: (callback: (valid: boolean) => void) => callback(true),
    })
    return () => h('form', slots.default?.())
  },
})

function mountDialog(editData: FoodItem | null = null) {
  return mount(FoodFormDialog, {
    props: { modelValue: true, editData },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: ElFormStub,
        ElFormItem: true,
        ElIcon: true,
        ElInput: true,
        ElInputNumber: true,
      },
    },
  })
}

describe('FoodFormDialog', () => {
  it('新增模式顯示新增文案與公開資料庫提醒', () => {
    const wrapper = mountDialog()
    const dialog = wrapper.findComponent(BaseFormDialogStub)

    expect(dialog.props('title')).toBe('新增食物')
    expect(dialog.props('confirmText')).toBe('確認新增')
    expect(wrapper.text()).toContain('新增後將進入')
    expect(wrapper.text()).toContain('新增模式')
  })

  it('編輯含進階營養資料的食物時顯示編輯文案並自動展開詳細資訊', () => {
    const wrapper = mountDialog(createFood({ name: '鮭魚', sugar: 1.2 }))
    const dialog = wrapper.findComponent(BaseFormDialogStub)

    expect(dialog.props('title')).toBe('編輯食物')
    expect(dialog.props('confirmText')).toBe('儲存變更')
    expect(wrapper.text()).not.toContain('新增後將進入')
    expect(wrapper.text()).toContain('收起詳細資訊')
    expect(wrapper.text()).toContain('編輯模式')
  })

  it('接著編輯沒有進階營養資料的食物時收起詳細資訊', async () => {
    const wrapper = mountDialog(createFood({ name: '鮭魚', sugar: 1.2 }))
    expect(wrapper.text()).toContain('收起詳細資訊')

    await wrapper.setProps({
      editData: createFood({
        name: '白飯',
        sugar: null,
        fiber: null,
        sodium: null,
        saturated_fat: null,
        trans_fat: null,
      }),
    })

    expect(wrapper.text()).not.toContain('收起詳細資訊')
  })

  it('L-063：進階營養切換按鈕輸出 aria-expanded 並以 aria-controls 關聯內容區', async () => {
    const wrapper = mountDialog(createFood({ name: '鮭魚', sugar: 1.2 }))
    const toggle = wrapper.get('button[aria-controls]')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find(`#${toggle.attributes('aria-controls')}`).exists()).toBe(true)
    await toggle.trigger('click')
    expect(wrapper.get('button[aria-controls]').attributes('aria-expanded')).toBe('false')
  })

  it('驗證成功後將完整表單資料 emit 給父層', async () => {
    const wrapper = mountDialog()

    wrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()

    expect(wrapper.emitted('submit')).toEqual([
      [
        expect.objectContaining({
          name: '',
          calories: 0,
          protein: 0,
          fat: 0,
          carbohydrates: 0,
          serving_amount: 1,
          serving_unit: '份',
        }),
        null,
      ],
    ])
  })

  it('送出中不再次驗證或 emit，避免重複提交', async () => {
    const wrapper = mount(FoodFormDialog, {
      props: { modelValue: true, loading: true },
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          ElForm: ElFormStub,
          ElFormItem: true,
          ElIcon: true,
          ElInput: true,
          ElInputNumber: true,
        },
      },
    })

    wrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()

    expect(wrapper.emitted('submit')).toBeUndefined()
  })
})

describe('FoodFormDialog：新增時附代表圖片', () => {
  const ElFormItemStub = defineComponent({
    name: 'ElFormItem',
    setup(_, { slots }) {
      return () => h('div', slots.default?.())
    },
  })
  const BaseImagePickFieldStub = defineComponent({
    name: 'BaseImagePickField',
    props: { modelValue: { type: Object, default: null } },
    emits: ['select', 'update:modelValue'],
    setup() {
      return () => h('div', { class: 'image-pick-stub' })
    },
  })

  function mountWithImage(canAttachImage: boolean, editData: FoodItem | null = null) {
    return mount(FoodFormDialog, {
      props: { modelValue: true, editData, canAttachImage },
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseImagePickField: BaseImagePickFieldStub,
          ElForm: ElFormStub,
          ElFormItem: ElFormItemStub,
          ElIcon: true,
          ElInput: true,
          ElInputNumber: true,
        },
      },
    })
  }

  it('選了合法圖片後，送出時連同檔案一起 emit', async () => {
    const wrapper = mountWithImage(true)
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    wrapper.findComponent(BaseImagePickFieldStub).vm.$emit('select', file)
    await flushPromises()
    wrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()

    expect(wrapper.emitted('submit')?.[0]?.[1]).toBe(file)
  })

  it('不支援的格式會提示且不寫入欄位', async () => {
    const wrapper = mountWithImage(true)

    wrapper
      .findComponent(BaseImagePickFieldStub)
      .vm.$emit('select', new File(['x'], 'a.bmp', { type: 'image/bmp' }))
    await flushPromises()
    wrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()

    expect(mocks.warning).toHaveBeenCalled()
    expect(wrapper.emitted('submit')?.[0]?.[1]).toBeNull()
  })

  it('沒有附圖權限或編輯模式時不顯示圖片欄位', () => {
    expect(mountWithImage(false).findComponent(BaseImagePickFieldStub).exists()).toBe(false)
    expect(mountWithImage(true, createFood()).findComponent(BaseImagePickFieldStub).exists()).toBe(
      false,
    )
  })
})
