import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import {
  ElInput,
  ElInputNumber,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
} from 'element-plus'
import Schema, { type Rules } from 'async-validator'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem } from '../types'
import { createFood } from '../test/fixtures'
import FoodFormDialog from './FoodFormDialog.vue'

const mocks = vi.hoisted(() => ({ warning: vi.fn(), valid: true }))

enableAutoUnmount(afterEach)
beforeEach(() => {
  mocks.warning.mockClear()
  mocks.valid = true
})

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
  props: { model: { type: Object, required: true }, rules: { type: Object, required: true } },
  setup(_, { expose, slots }) {
    expose({
      validate: (callback: (valid: boolean) => void) => callback(mocks.valid),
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

  it('進階營養切換按鈕輸出 aria-expanded 並以 aria-controls 關聯內容區', async () => {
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

  describe('廠商、分類與過敏原序列化', () => {
    async function submitWith(
      wrapper: ReturnType<typeof mountDialog>,
    ): Promise<Record<string, unknown>> {
      wrapper.findComponent(BaseFormDialogStub).vm.$emit('confirm')
      await flushPromises()
      return wrapper.emitted('submit')![0]![0] as Record<string, unknown>
    }
    type DialogVm = { allergenMode: string; allergenCodes: string[] }

    it('過敏原「未知」送 null，不是空陣列（null 絕不能變成安全）', async () => {
      const wrapper = mountDialog()
      expect((await submitWith(wrapper)).allergens).toBeNull()
    })

    it('過敏原「確認沒有」送 []', async () => {
      const wrapper = mountDialog()
      ;(wrapper.vm as unknown as DialogVm).allergenMode = 'none'
      expect((await submitWith(wrapper)).allergens).toEqual([])
    })

    it('過敏原「有以下」送勾選的代碼', async () => {
      const wrapper = mountDialog()
      const vm = wrapper.vm as unknown as DialogVm
      vm.allergenMode = 'listed'
      vm.allergenCodes = ['milk', 'egg']
      expect((await submitWith(wrapper)).allergens).toEqual(['milk', 'egg'])
    })

    it('選「有以下」但一個都沒勾，視為未知（null），不誤送成「確認沒有」', async () => {
      const wrapper = mountDialog()
      ;(wrapper.vm as unknown as DialogVm).allergenMode = 'listed'
      expect((await submitWith(wrapper)).allergens).toBeNull()
    })

    it('編輯時依食物現況還原三態：null→未知、[]→確認沒有、有值→列出', async () => {
      const unknown = mountDialog(createFood({ allergens: null }))
      expect((unknown.vm as unknown as DialogVm).allergenMode).toBe('unknown')

      const none = mountDialog(createFood({ allergens: [] }))
      expect((none.vm as unknown as DialogVm).allergenMode).toBe('none')

      const listed = mountDialog(createFood({ allergens: ['soy'] }))
      const vm = listed.vm as unknown as DialogVm
      expect(vm.allergenMode).toBe('listed')
      expect(vm.allergenCodes).toEqual(['soy'])
    })

    it('編輯時帶出廠商、分類、咖啡因，並原樣送回', async () => {
      const wrapper = mountDialog(
        createFood({
          vendors: [
            { id: 1, name: '全家' },
            { id: 2, name: '7-11' },
          ],
          category_id: 4,
          caffeine: 20,
        }),
      )

      expect(await submitWith(wrapper)).toMatchObject({
        vendor_ids: [1, 2],
        category_id: 4,
        caffeine: 20,
      })
    })

    it('新增時預設不指定廠商與分類', async () => {
      const wrapper = mountDialog()

      expect(await submitWith(wrapper)).toMatchObject({
        vendor_ids: [],
        category_id: null,
        caffeine: null,
      })
    })
  })
})

describe('FoodFormDialog：輸入契約', () => {
  it('超長名稱不能通過表單驗證', async () => {
    const wrapper = mountDialog(createFood({ name: '名'.repeat(101) }))
    const form = wrapper.findComponent(ElFormStub)
    await expect(
      new Schema(form.props('rules') as Rules).validate(form.props('model')),
    ).rejects.toMatchObject({
      fields: { name: expect.any(Array) },
    })
    wrapper.unmount()
  })
  it.each(['protein', 'fat', 'carbohydrates', 'total_servings'] as const)(
    '%s 清空不能通過驗證',
    async (field) => {
      const wrapper = mountDialog(createFood({ name: '有效食物' }))
      const form = wrapper.findComponent(ElFormStub)
      const data = { ...form.props('model'), [field]: null }
      await expect(new Schema(form.props('rules') as Rules).validate(data)).rejects.toMatchObject({
        fields: { [field]: expect.any(Array) },
      })
      wrapper.unmount()
    },
  )
})

describe('FoodFormDialog：欄位互動與生命週期', () => {
  const FormItemSlotStub = defineComponent({
    name: 'ElFormItem',
    props: { label: String },
    setup(_, { slots }) {
      return () => h('div', slots.default?.())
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

  function mountInteractive(
    editData: FoodItem | null = null,
  ): ReturnType<typeof mount<typeof FoodFormDialog>> {
    return mount(FoodFormDialog, {
      props: {
        modelValue: true,
        editData,
        canAttachImage: true,
        vendors: [
          {
            id: 1,
            code: 'family',
            name: '全家',
            channel: 'convenience_store',
            channel_label: '超商',
            sort_order: 1,
            is_active: true,
          },
        ],
        categories: [{ id: 3, code: 'drink', name: '飲料', sort_order: 1, is_active: true }],
        allergenOptions: [
          { value: 'milk', label: '牛奶' },
          { value: 'egg', label: '蛋' },
        ],
      },
      global: {
        components: { ElInput, ElInputNumber, ElSelect, ElOption, ElRadioGroup, ElRadioButton },
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          BaseImagePickField: ImagePickStub,
          ElForm: ElFormStub,
          ElFormItem: FormItemSlotStub,
          ElIcon: true,
        },
      },
    })
  }

  function item(
    wrapper: ReturnType<typeof mountInteractive>,
    label: string,
  ): VueWrapper<InstanceType<typeof FormItemSlotStub>> {
    const field = wrapper
      .findAllComponents(FormItemSlotStub)
      .find((node) => node.props('label') === label)
    if (!field) throw new Error(`Missing field: ${label}`)
    return field
  }

  async function submit(wrapper: ReturnType<typeof mountInteractive>): Promise<void> {
    wrapper.getComponent(BaseFormDialogStub).vm.$emit('confirm')
    await flushPromises()
  }

  it('基本、份量與進階營養欄位更新後，以完整資料與過敏原送出', async () => {
    const wrapper = mountInteractive()
    for (const [label, value] of [
      ['食物名稱', '豆漿'],
      ['品牌 (選填)', '測試品牌'],
      ['描述 (選填)', '無糖'],
      ['單位', 'ml'],
    ]) {
      item(wrapper, label!).getComponent(ElInput).vm.$emit('update:modelValue', value)
    }
    for (const [label, value] of [
      ['數量', 250],
      ['包裝含份數', 2],
      ['熱量 (Calories)', 120],
      ['蛋白質 (P)', 10],
      ['脂肪 (F)', 4],
      ['碳水 (C)', 11],
      ['糖 (Sugar)', 2],
      ['膳食纖維 (Fiber)', 3],
      ['鈉 (Sodium - mg)', 50],
      ['咖啡因 (mg / 每份)', 5],
      ['飽和脂肪', 1],
      ['反式脂肪', 0],
    ] as const) {
      item(wrapper, label).getComponent(ElInputNumber).vm.$emit('update:modelValue', value)
    }
    item(wrapper, '廠商 (選填，可多選)').getComponent(ElSelect).vm.$emit('update:modelValue', [1])
    item(wrapper, '分類 (選填)').getComponent(ElSelect).vm.$emit('update:modelValue', 3)
    await wrapper.get('button[aria-controls]').trigger('click')
    item(wrapper, '過敏原').getComponent(ElRadioGroup).vm.$emit('update:modelValue', 'listed')
    await flushPromises()
    const allergenSelect = item(wrapper, '過敏原').getComponent(ElSelect)
    expect(
      allergenSelect.findAllComponents(ElOption).map((option) => option.props('label')),
    ).toEqual(['牛奶', '蛋'])
    allergenSelect.vm.$emit('update:modelValue', ['milk', 'egg'])
    await submit(wrapper)

    expect(wrapper.emitted('submit')).toEqual([
      [
        {
          name: '豆漿',
          brand: '測試品牌',
          description: '無糖',
          serving_amount: 250,
          serving_unit: 'ml',
          total_servings: 2,
          calories: 120,
          protein: 10,
          fat: 4,
          carbohydrates: 11,
          sugar: 2,
          fiber: 3,
          sodium: 50,
          caffeine: 5,
          saturated_fat: 1,
          trans_fat: 0,
          vendor_ids: [1],
          category_id: 3,
          allergens: ['milk', 'egg'],
        },
        null,
      ],
    ])
  })

  it('編輯保留已停用的廠商和分類選項，使用者能取消，已啟用項目不重複', async () => {
    const wrapper = mountInteractive(
      createFood({
        vendors: [
          { id: 1, name: '全家' },
          { id: 9, name: '舊廠商' },
        ],
        category_id: 8,
        category_name: '舊分類',
      }),
    )
    const vendor = item(wrapper, '廠商 (選填，可多選)').getComponent(ElSelect)
    const category = item(wrapper, '分類 (選填)').getComponent(ElSelect)
    expect(vendor.props('modelValue')).toEqual([1, 9])
    expect(vendor.props('multipleLimit')).toBe(10)
    expect(vendor.findAllComponents(ElOption).map((option) => option.props('label'))).toEqual([
      '全家',
      '舊廠商（已停用）',
    ])
    expect(category.findAllComponents(ElOption).map((option) => option.props('label'))).toEqual([
      '飲料',
      '舊分類（已停用）',
    ])
    vendor.vm.$emit('update:modelValue', [1])
    category.vm.$emit('update:modelValue', null)
    await submit(wrapper)
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      vendor_ids: [1],
      category_id: null,
    })

    await wrapper.setProps({ editData: createFood({ category_id: 3, category_name: '飲料' }) })
    expect(category.findAllComponents(ElOption).map((option) => option.props('label'))).toEqual([
      '飲料',
    ])
    await wrapper.setProps({ editData: createFood({ category_id: 8, category_name: null }) })
    expect(category.findAllComponents(ElOption).map((option) => option.props('label'))).toEqual([
      '飲料',
      '（已停用）',
    ])
  })

  it('新增關閉後清空表單、圖片及進階狀態；送出的快照不受後續輸入影響', async () => {
    const wrapper = mountInteractive()
    const file = new File(['x'], 'food.png', { type: 'image/png' })
    item(wrapper, '食物名稱').getComponent(ElInput).vm.$emit('update:modelValue', '豆漿')
    wrapper.getComponent(ImagePickStub).vm.$emit('select', file)
    item(wrapper, '廠商 (選填，可多選)').getComponent(ElSelect).vm.$emit('update:modelValue', [1])
    await wrapper.get('button[aria-controls]').trigger('click')
    await submit(wrapper)
    const snapshot = wrapper.emitted('submit')?.[0]
    expect(snapshot?.[1]).toBe(file)
    wrapper.getComponent(BaseFormDialogStub).vm.$emit('update:modelValue', false)
    wrapper.getComponent(BaseFormDialogStub).vm.$emit('close')
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    expect(item(wrapper, '食物名稱').getComponent(ElInput).props('modelValue')).toBe('')
    expect(wrapper.getComponent(ImagePickStub).props('modelValue')).toBeNull()
    expect(wrapper.get('button[aria-controls]').attributes('aria-expanded')).toBe('false')
    await submit(wrapper)
    expect(wrapper.emitted('submit')?.[1]).toEqual([
      expect.objectContaining({
        name: '',
        serving_amount: 1,
        serving_unit: '份',
        total_servings: 1,
        calories: 0,
        protein: 0,
        fat: 0,
        carbohydrates: 0,
        vendor_ids: [],
        category_id: null,
        allergens: null,
      }),
      null,
    ])
    expect(snapshot?.[0]).toMatchObject({ name: '豆漿', vendor_ids: [1] })
  })

  it('編輯關閉保留內容；切回新增時重設資料與過敏原', async () => {
    const wrapper = mountInteractive(createFood({ name: '鮭魚', allergens: ['milk'], sodium: 10 }))
    wrapper.getComponent(BaseFormDialogStub).vm.$emit('close')
    await flushPromises()
    expect(item(wrapper, '食物名稱').getComponent(ElInput).props('modelValue')).toBe('鮭魚')

    await wrapper.setProps({ editData: null })
    expect(item(wrapper, '食物名稱').getComponent(ElInput).props('modelValue')).toBe('')
    expect(item(wrapper, '過敏原').getComponent(ElRadioGroup).props('modelValue')).toBe('unknown')
    expect(wrapper.findComponent(ImagePickStub).exists()).toBe(true)
    await submit(wrapper)
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ allergens: null, sodium: null })
  })

  it('圖片清除與權限撤回後送 null；錯誤格式保留先前合法圖片且只有一次警告', async () => {
    const wrapper = mountInteractive()
    const file = new File(['x'], 'food.png', { type: 'image/png' })
    wrapper.getComponent(ImagePickStub).vm.$emit('select', file)
    wrapper
      .getComponent(ImagePickStub)
      .vm.$emit('select', new File(['x'], 'bad.bmp', { type: 'image/bmp' }))
    await submit(wrapper)
    expect(mocks.warning).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('submit')?.[0]?.[1]).toBe(file)
    wrapper.getComponent(ImagePickStub).vm.$emit('update:modelValue', null)
    await submit(wrapper)
    expect(wrapper.emitted('submit')?.[1]?.[1]).toBeNull()
    wrapper.getComponent(ImagePickStub).vm.$emit('select', file)
    await wrapper.setProps({ canAttachImage: false })
    await submit(wrapper)
    expect(wrapper.findComponent(ImagePickStub).exists()).toBe(false)
    expect(wrapper.emitted('submit')?.[2]?.[1]).toBeNull()
  })

  it('驗證不通過不 emit；修正後才允許送出', async () => {
    const wrapper = mountInteractive()
    mocks.valid = false
    await submit(wrapper)
    expect(wrapper.emitted('submit')).toBeUndefined()
    mocks.valid = true
    item(wrapper, '食物名稱').getComponent(ElInput).vm.$emit('update:modelValue', '合法食物')
    await submit(wrapper)
    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ name: '合法食物' })
  })
})
