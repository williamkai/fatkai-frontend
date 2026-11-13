import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type PropType } from 'vue'
import Schema, { type Rules, type ValidateError } from 'async-validator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ElButton, ElDialog, ElFormItem, ElInput, ElOption, ElSelect, ElSwitch } from 'element-plus'
import BaseFormDialog from '@/components/Base/BaseFormDialog.vue'
import type {
  AdminProduct,
  AdminProductCategory,
  ProductFormValue,
  ProductImageFormItem,
  ProductVariantFormRow,
} from '../types'
import AdminShopProductFormDialog from './AdminShopProductFormDialog.vue'

const mocks = vi.hoisted(() => ({ warning: vi.fn() }))
vi.mock('element-plus', async (importOriginal) => ({
  ...(await importOriginal<typeof import('element-plus')>()),
  ElMessage: { warning: mocks.warning },
}))

const DialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: {
    modelValue: Boolean,
    title: String,
    confirmText: String,
    loading: Boolean,
    dirty: Boolean,
  },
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
    model: { type: Object as PropType<ProductFormValue>, required: true },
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

const VariantEditorStub = defineComponent({
  name: 'AdminShopVariantEditor',
  props: { modelValue: { type: Array as PropType<ProductVariantFormRow[]>, required: true } },
  emits: ['update:modelValue'],
  setup: () => () => h('div'),
})
const ImageEditorStub = defineComponent({
  name: 'AdminShopImageEditor',
  props: {
    modelValue: { type: Array as PropType<ProductImageFormItem[]>, required: true },
    upload: { type: Function, required: true },
    uploading: Boolean,
  },
  emits: ['update:modelValue'],
  setup: () => () => h('div'),
})

const categories: AdminProductCategory[] = [
  { id: 3, name: '配件', sort_order: 0, is_active: true },
  { id: 4, name: '舊分類', sort_order: 1, is_active: false },
]
const product: AdminProduct = {
  id: 5,
  category_id: 4,
  category_name: '舊分類',
  name: '棒球帽',
  description: '好戴',
  is_listed: true,
  variants: [
    { id: 10, name: '藍色', price: 390, is_listed: true, sort_order: 0 },
    { id: 11, name: '紅色', price: 450, is_listed: false, sort_order: 1 },
  ],
  images: [{ file_id: 7, url: '/v1/files/public/a.png', sort_order: 0 }],
  created_at: '2026-11-11T00:00:00Z',
  updated_at: '2026-11-11T00:00:00Z',
}
const uploadImages = vi.fn()

function mountDialog(
  props: Partial<InstanceType<typeof AdminShopProductFormDialog>['$props']> = {},
  realDialog: boolean = false,
): ReturnType<typeof mount> {
  return mount(AdminShopProductFormDialog, {
    attachTo: realDialog ? document.body : undefined,
    props: { modelValue: true, categories, uploadImages, ...props },
    global: {
      components: {
        BaseFormDialog,
        ElButton,
        ElDialog,
        ElFormItem,
        ElInput,
        ElOption,
        ElSelect,
        ElSwitch,
      },
      stubs: {
        BaseFormDialog: realDialog ? false : DialogStub,
        ...(realDialog ? { teleport: false, transition: false } : {}),
        ElForm: FormStub,
        ElFormItem: { template: '<label><slot /></label>' },
        AdminShopVariantEditor: VariantEditorStub,
        AdminShopImageEditor: ImageEditorStub,
      },
    },
  })
}

const NAME_INPUT = 'input[placeholder="例如：棒球帽"]'

async function confirm(wrapper: ReturnType<typeof mount>): Promise<void> {
  await wrapper.get('[data-test="confirm"]').trigger('click')
  await flushPromises()
}

async function setVariants(
  wrapper: ReturnType<typeof mount>,
  rows: ProductVariantFormRow[],
): Promise<void> {
  wrapper.getComponent(VariantEditorStub).vm.$emit('update:modelValue', rows)
  await flushPromises()
}

const row = (overrides: Partial<ProductVariantFormRow>): ProductVariantFormRow => ({
  key: `k-${overrides.name ?? ''}-${overrides.id ?? 'new'}`,
  id: null,
  name: '藍色',
  price: 390,
  is_listed: true,
  ...overrides,
})

enableAutoUnmount(afterEach)

describe('AdminShopProductFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('新增預設未上架並帶一筆空白規格；必填未填顯示錯誤，不送出', async () => {
    const wrapper = mountDialog()
    expect(wrapper.text()).toContain('新增商品')
    expect(wrapper.getComponent(VariantEditorStub).props('modelValue')).toEqual([
      expect.objectContaining({ id: null, name: '', price: null, is_listed: true }),
    ])
    expect(wrapper.getComponent(FormStub).props('model')).toMatchObject({ is_listed: false })
    // 停用的分類不提供給新商品選用
    expect(wrapper.findAllComponents(ElOption).map((option) => option.props('value'))).toEqual([3])

    await confirm(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('請輸入商品名稱'))
    expect(wrapper.text()).toContain('請選擇商品分類')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it.each([
    [[row({ name: '  ' })], '請填寫每一筆規格的名稱'],
    [[row({ name: 'Blue' }), row({ name: 'blue ' })], '規格名稱不可重複'],
    [[row({ price: null })], '請填寫每一筆規格的價格'],
  ])('規格有問題時同步提示且不送出', async (rows: ProductVariantFormRow[], message: string) => {
    const wrapper = mountDialog()
    await wrapper.get(NAME_INPUT).setValue('棒球帽')
    wrapper.getComponent(ElSelect).vm.$emit('update:modelValue', 3)
    await setVariants(wrapper, rows)

    await confirm(wrapper)

    expect(mocks.warning).toHaveBeenCalledWith(message)
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('新增送出去除空白的完整內容，新規格不帶 id，圖片依順序送檔案 id', async () => {
    const wrapper = mountDialog()
    await wrapper.get(NAME_INPUT).setValue('  棒球帽 ')
    wrapper.getComponent(ElSelect).vm.$emit('update:modelValue', 3)
    await setVariants(wrapper, [row({ name: ' 藍色 ' }), row({ name: '紅色', price: 450 })])
    wrapper.getComponent(ImageEditorStub).vm.$emit('update:modelValue', [
      { file_id: 9, url: '/b.png' },
      { file_id: 7, url: '/a.png' },
    ])
    await flushPromises()

    await confirm(wrapper)

    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          category_id: 3,
          name: '棒球帽',
          description: '',
          is_listed: false,
          variants: [
            { name: '藍色', price: 390, is_listed: true },
            { name: '紅色', price: 450, is_listed: true },
          ],
          image_file_ids: [9, 7],
        },
      ],
    ])
    expect(wrapper.getComponent(ImageEditorStub).props('upload')).toBe(uploadImages)
  })

  it('編輯帶入既有資料：保留目前所屬的停用分類，既有規格送出時帶 id', async () => {
    const wrapper = mountDialog({ product })
    expect(wrapper.text()).toContain('編輯商品')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('儲存變更')
    const options = wrapper.findAllComponents(ElOption)
    expect(options.map((option) => option.props('value'))).toEqual([3, 4])
    expect(options[1]!.props('label')).toBe('舊分類（已停用）')
    expect(wrapper.getComponent(ImageEditorStub).props('modelValue')).toEqual([
      { file_id: 7, url: '/v1/files/public/a.png' },
    ])

    await confirm(wrapper)

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      category_id: 4,
      name: '棒球帽',
      description: '好戴',
      is_listed: true,
      variants: [
        { id: 10, name: '藍色', price: 390, is_listed: true },
        { id: 11, name: '紅色', price: 450, is_listed: false },
      ],
      image_file_ids: [7],
    })
  })

  it('送出中或圖片上傳中即使收到 confirm 也不 emit', async () => {
    const wrapper = mountDialog({ product, loading: true })
    await confirm(wrapper)
    await wrapper.setProps({ loading: false, uploading: true })
    await confirm(wrapper)
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.getComponent(DialogStub).props('loading')).toBe(false)
    expect(wrapper.getComponent(ImageEditorStub).props('uploading')).toBe(true)
  })

  it('未修改時直接關閉；有未儲存變更時改為要求確認，重開後回到乾淨狀態', async () => {
    const wrapper = mountDialog({ product })
    expect(wrapper.getComponent(DialogStub).props('dirty')).toBe(false)
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])

    await wrapper.get(NAME_INPUT).setValue('改過的名稱')
    expect(wrapper.getComponent(DialogStub).props('dirty')).toBe(true)
    await wrapper.get('[data-test="close"]').trigger('click')
    expect(wrapper.emitted('discard-request')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')).toHaveLength(1)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, product: null })
    expect(wrapper.get<HTMLInputElement>(NAME_INPUT).element.value).toBe('')
    expect(wrapper.getComponent(DialogStub).props('dirty')).toBe(false)
  })

  it.each([null, product])(
    '新增／編輯成功由父層關閉時，真實 Dialog 不再詢問放棄變更（案例 %#）',
    async (savedProduct: AdminProduct | null): Promise<void> => {
      const wrapper = mountDialog({ product: savedProduct }, true)
      await flushPromises()
      await vi.waitFor(() => expect(wrapper.find(NAME_INPUT).exists()).toBe(true))
      await wrapper.get(NAME_INPUT).setValue('棒球帽')
      wrapper.getComponent(ElSelect).vm.$emit('update:modelValue', 3)
      await setVariants(wrapper, [row({})])
      const submitButton = wrapper
        .findAll('button')
        .find((button) => button.text() === (savedProduct ? '儲存變更' : '確認新增'))!
      await submitButton.trigger('click')
      await flushPromises()
      expect(wrapper.emitted('submit')).toHaveLength(1)

      // 對應 AdminShopView 在 createProduct 回傳成功後將 v-model 設為 false。
      await wrapper.setProps({ modelValue: false })
      await vi.waitFor(() =>
        expect(wrapper.getComponent(ElDialog).emitted('closed')).toHaveLength(1),
      )
      expect(wrapper.emitted('discard-request')).toBeUndefined()
    },
  )

  it('未儲存內容確認放棄後關閉，真實 Dialog 不重複詢問第二次', async (): Promise<void> => {
    const wrapper = mountDialog({ product }, true)
    await vi.waitFor(() => expect(wrapper.find(NAME_INPUT).exists()).toBe(true))
    await wrapper.get(NAME_INPUT).setValue('未儲存的名稱')
    const cancelButton = wrapper.findAll('button').find((button) => button.text() === '取消')!
    await cancelButton.trigger('click')
    expect(wrapper.emitted('discard-request')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await wrapper.setProps({ modelValue: false })
    await vi.waitFor(() => expect(wrapper.getComponent(ElDialog).emitted('closed')).toHaveLength(1))
    expect(wrapper.emitted('discard-request')).toHaveLength(1)
  })
})
