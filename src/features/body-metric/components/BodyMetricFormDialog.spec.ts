import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActivityLevel } from '@/features/body-metric/types'
import { createBodyMetric } from '../test/fixtures'
import BodyMetricFormDialog from './BodyMetricFormDialog.vue'

const mocks = vi.hoisted(() => ({
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
}))

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom-start' },
    pickerPopperOptions: {},
  }),
}))

const BaseFormDialogStub = defineComponent({
  name: 'BaseFormDialog',
  props: { loading: Boolean, modelValue: Boolean, title: String },
  emits: {
    confirm: (): boolean => true,
    'update:modelValue': (value: boolean): boolean => typeof value === 'boolean',
  },
  setup(props, { emit, slots }) {
    return () =>
      h('section', { 'data-title': props.title }, [
        slots.default?.(),
        slots['footer-center']?.(),
        h('button', {
          'data-test': 'confirm',
          disabled: props.loading,
          onClick: () => emit('confirm'),
        }),
      ])
  },
})

const ModelInputStub = defineComponent({
  name: 'ModelInput',
  inheritAttrs: false,
  props: { modelValue: { required: false } },
  emits: {
    'update:modelValue': (value: unknown): boolean => value !== Symbol.for('invalid'),
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        value: String(props.modelValue ?? ''),
        onInput: (event: Event) => {
          const raw = (event.target as HTMLInputElement).value
          emit('update:modelValue', raw === '' ? null : Number(raw))
        },
      })
  },
})

const SelectStub = defineComponent({
  name: 'ElSelect',
  inheritAttrs: false,
  props: { modelValue: { required: false } },
  emits: {
    'update:modelValue': (value: ActivityLevel): boolean => Boolean(value),
  },
  setup(props, { attrs, emit, slots }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-value': String(props.modelValue ?? ''),
          onClick: () => emit('update:modelValue', ActivityLevel.ACTIVE),
        },
        slots.default?.(),
      )
  },
})

function mountDialog(
  editData: ReturnType<typeof createBodyMetric> | null = null,
  loading = false,
  extraProps: Record<string, unknown> = {},
): ReturnType<typeof mount> {
  return mount(BodyMetricFormDialog, {
    props: {
      defaultDate: '2026-07-25',
      editData,
      loading,
      modelValue: true,
      ...extraProps,
    },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElDatePicker: ModelInputStub,
        ElIcon: true,
        ElInputNumber: ModelInputStub,
        ElOption: true,
        ElSelect: SelectStub,
      },
    },
  })
}

describe('BodyMetricFormDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('新增模式使用預設日期，驗證體重後送出完整 payload', async () => {
    const wrapper = mountDialog()

    expect(wrapper.attributes('data-title')).toBe('新增體態紀錄')
    expect(wrapper.find('[aria-label="紀錄日期"]').exists()).toBe(true)
    await wrapper.get('[data-test="confirm"]').trigger('click')
    expect(mocks.warning).toHaveBeenCalledWith('請輸入體重')
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.get('[aria-label="體重（公斤）"]').setValue('70.5')
    await wrapper.get('[aria-label="身高（公分）"]').setValue('170')
    await wrapper.get('[aria-label="活動量"]').trigger('click')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      activity_level: ActivityLevel.ACTIVE,
      height: 170,
      record_date: '2026-07-25',
      weight: 70.5,
    })
  })

  it('編輯模式保留零體脂並只送出可更新欄位', async () => {
    const wrapper = mountDialog(createBodyMetric({ body_fat: 0 }))

    expect(wrapper.text()).toContain('編輯模式')
    expect(wrapper.text()).toContain('測量日建立後不可變更')
    expect(wrapper.find('[aria-label="紀錄日期"]').exists()).toBe(false)
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toEqual({
      activity_level: ActivityLevel.MODERATE,
      body_fat: 0,
      height: 170,
      weight: 70,
    })
  })

  it('編輯模式清空體脂率輸入框，送出 body_fat: null 以清除該欄', async () => {
    const wrapper = mountDialog(createBodyMetric({ body_fat: 20 }))

    await wrapper.get('[aria-label="體脂率（百分比）"]').setValue('')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ body_fat: null })
  })

  it('loading 時 confirm handler 自身不送出', async () => {
    const wrapper = mountDialog(createBodyMetric(), true)

    wrapper.getComponent(BaseFormDialogStub).vm.$emit('confirm')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('shouldUseOnlinePath 為 true 時（一般瀏覽器分頁），即使 isSyncEnabled 為 false 也不強制身高與活動量必填', async () => {
    const wrapper = mountDialog(null, false, { isSyncEnabled: false, shouldUseOnlinePath: true })

    await wrapper.get('[aria-label="體重（公斤）"]').setValue('70.5')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(mocks.warning).not.toHaveBeenCalledWith('目前不會即時同步，身高與活動量為必填')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ weight: 70.5, height: null })
  })

  it('shouldUseOnlinePath 為 false 時，身高與活動量仍為必填', async () => {
    const wrapper = mountDialog(null, false, { shouldUseOnlinePath: false })

    await wrapper.get('[aria-label="體重（公斤）"]').setValue('70.5')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(mocks.warning).toHaveBeenCalledWith('目前不會即時同步，身高與活動量為必填')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('isNeverSynced 為 true 時（這筆從沒推送成功過），即使 shouldUseOnlinePath 為 true 也強制必填', async () => {
    const wrapper = mountDialog(createBodyMetric({ height: null, activity_level: null }), false, {
      shouldUseOnlinePath: true,
      isNeverSynced: true,
    })

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(mocks.warning).toHaveBeenCalledWith('目前不會即時同步，身高與活動量為必填')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('isNeverSynced 為 true 時，紀錄日期仍可編輯並隨表單送出（伺服器上根本沒有對應資源，不受建立後不可變更限制）', async () => {
    const wrapper = mountDialog(createBodyMetric({ record_date: '2026-07-20' }), false, {
      isNeverSynced: true,
    })

    expect(wrapper.text()).not.toContain('測量日建立後不可變更')
    const datePicker = wrapper
      .findAllComponents(ModelInputStub)
      .find((c) => c.attributes('aria-label') === '紀錄日期')
    expect(datePicker).toBeDefined()
    await datePicker?.vm.$emit('update:modelValue', '2026-07-22')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ record_date: '2026-07-22' })
  })
})
