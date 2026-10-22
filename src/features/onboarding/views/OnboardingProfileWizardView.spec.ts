import { mount, type VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { UseOnboardingProfileWizardReturn } from '../composables/useOnboardingWizard'
import { DIET_MACRO_PRESETS } from '../constants/dietMacroPresets'
import OnboardingProfileWizardView from './OnboardingProfileWizardView.vue'

const mocks = vi.hoisted(() => ({
  applyMacroPreset: vi.fn(),
  goNextProfileStep: vi.fn(() => Promise.resolve(true)),
  goPrevProfileStep: vi.fn(),
  setGoalType: vi.fn(),
  submitProfileAndGoBody: vi.fn(() => Promise.resolve()),
  useOnboardingProfileWizard: vi.fn(),
}))

vi.mock('../composables/useOnboardingWizard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../composables/useOnboardingWizard')>()
  return {
    ...actual,
    useOnboardingProfileWizard: mocks.useOnboardingProfileWizard,
  }
})

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: ref('bottom'),
    pickerPopperOptions: {},
  }),
}))

const PassThroughStub = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('div', attrs, slots.default?.())
  },
})

const BaseLoadingStub = defineComponent({
  name: 'BaseLoading',
  props: {
    active: { type: Boolean, required: true },
  },
  setup(props) {
    return () => h('div', { 'data-active': String(props.active), 'data-test': 'loading' })
  },
})

function fieldStub(name: string, tag = 'input') {
  return defineComponent({
    name,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(tag, attrs, slots.default?.())
    },
  })
}

function createState(
  overrides: {
    isLoadingInit?: boolean
    isSaving?: boolean
    profileStep?: number
    selectedPresetId?: 'balanced' | 'high_protein' | 'low_carb' | 'keto' | 'custom' | null
    showAdvancedMacros?: boolean
  } = {},
): UseOnboardingProfileWizardReturn {
  const profileForm = reactive({
    birthday: null,
    calorie_offset: 0,
    carbs_ratio: 50,
    fat_ratio: 30,
    gender: null,
    goal_type: 'maintain' as const,
    nickname: null,
    protein_ratio: 20,
    purpose: null,
    target_weight_kg: 70,
  })

  return {
    activityOptions: [],
    applyMacroPreset: mocks.applyMacroPreset,
    calorieOffsetHint: computed(() => '建議維持 0 kcal'),
    dietMacroPresets: DIET_MACRO_PRESETS,
    goalDirectionWarning: computed(() => '請確認熱量方向'),
    goNextProfileStep: mocks.goNextProfileStep,
    goPrevProfileStep: mocks.goPrevProfileStep,
    isLoadingInit: ref(overrides.isLoadingInit ?? false),
    isMacrosValid: computed(() => true),
    isSaving: ref(overrides.isSaving ?? false),
    macrosTotal: computed(() => 100),
    profileForm,
    profileStep: ref(overrides.profileStep ?? 0),
    profileStepCount: 4,
    selectedPresetId: ref(overrides.selectedPresetId ?? 'balanced'),
    setGoalType: mocks.setGoalType,
    showAdvancedMacros: ref(overrides.showAdvancedMacros ?? false),
    submitProfileAndGoBody: mocks.submitProfileAndGoBody,
    targetWeightHint: computed(() => '請填寫合理目標'),
  }
}

function mountView(state: UseOnboardingProfileWizardReturn): VueWrapper {
  mocks.useOnboardingProfileWizard.mockReturnValue(state)
  return mount(OnboardingProfileWizardView, {
    global: {
      stubs: {
        BaseCard: PassThroughStub,
        BaseLoading: BaseLoadingStub,
        ElDatePicker: fieldStub('ElDatePicker'),
        ElForm: PassThroughStub,
        ElFormItem: PassThroughStub,
        ElIcon: true,
        ElInput: fieldStub('ElInput'),
        ElInputNumber: fieldStub('ElInputNumber'),
        ElOption: true,
        ElSelect: fieldStub('ElSelect', 'select'),
        ElSwitch: fieldStub('ElSwitch', 'button'),
      },
    },
  })
}

describe('OnboardingProfileWizardView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('暱稱、性別與生日步驟提供 name／label，primary 只觸發下一步', async () => {
    const nickname = mountView(createState())
    expect(nickname.get('[name="nickname"]').attributes()).toMatchObject({
      'aria-label': '顯示暱稱',
      autocomplete: 'name',
    })
    expect(nickname.get('[aria-label="基本資料設定步驟"]').attributes('aria-label')).toBe(
      '基本資料設定步驟',
    )
    await nickname.findAll('button')[1]!.trigger('click')
    expect(mocks.goNextProfileStep).toHaveBeenCalledTimes(1)

    const gender = mountView(createState({ profileStep: 1 }))
    expect(gender.get('[name="gender"]').attributes('aria-label')).toBe('性別')
    expect(gender.get('[name="birthday"]').attributes('aria-label')).toBe('生日')
  })

  it('F-C05：生日選擇器停用台北今天之後的日期', () => {
    const wrapper = mountView(createState({ profileStep: 1 }))
    const picker = wrapper.findComponent({ name: 'ElDatePicker' })
    const disabledDate = picker.vm.$attrs['disabled-date'] as (d: Date) => boolean
    expect(typeof disabledDate).toBe('function')
    expect(disabledDate(new Date(2999, 0, 1))).toBe(true)
    expect(disabledDate(new Date(2000, 0, 1))).toBe(false)
  })

  it('飲食目標欄位有用途名稱，選擇變更交給 setGoalType 並呈現方向提醒', () => {
    const wrapper = mountView(createState({ profileStep: 2 }))
    const goalSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    if (!goalSelect) throw new Error('Goal type select should render')

    goalSelect.vm.$emit('update:modelValue', 'cut')

    expect(wrapper.get('[name="goal_type"]').attributes('aria-label')).toBe('飲食目標')
    expect(wrapper.get('[name="calorie_offset"]').attributes('aria-label')).toBe(
      '每日熱量調整（大卡）',
    )
    expect(wrapper.get('[name="target_weight_kg"]').attributes('aria-label')).toBe(
      '目標體重（公斤）',
    )
    expect(wrapper.get('[role="status"]').attributes('aria-live')).toBe('polite')
    expect(mocks.setGoalType).toHaveBeenCalledWith('cut')
  })

  it('Macro preset 有 pressed state，自訂欄位與 switch 具 accessible name', async () => {
    const wrapper = mountView(
      createState({
        profileStep: 3,
        selectedPresetId: 'balanced',
        showAdvancedMacros: true,
      }),
    )
    const presetButtons = wrapper.findAll('button[aria-pressed]')

    expect(presetButtons).toHaveLength(DIET_MACRO_PRESETS.length)
    expect(presetButtons[0]!.attributes('aria-pressed')).toBe('true')
    await presetButtons[1]!.trigger('click')
    expect(mocks.applyMacroPreset).toHaveBeenCalledWith('high_protein')
    expect(wrapper.get('#onboarding-advanced-macros').attributes('aria-label')).toBe(
      '切換自訂營養素比例',
    )
    expect(wrapper.get('[name="carbs_ratio"]').attributes('aria-label')).toContain('碳水')
    expect(wrapper.get('[name="protein_ratio"]').attributes('aria-label')).toContain('蛋白質')
    expect(wrapper.get('[name="fat_ratio"]').attributes('aria-label')).toContain('脂肪')
  })

  it('最後一步 primary 送出、上一步委派；儲存中兩個導覽按鈕禁用且 primary busy', async () => {
    const ready = mountView(createState({ profileStep: 3 }))
    const readyButtons = ready
      .findAll('button')
      .filter((button) => !button.attributes('aria-pressed'))

    await readyButtons[1]!.trigger('click')
    await readyButtons[2]!.trigger('click')

    expect(mocks.goPrevProfileStep).toHaveBeenCalledTimes(1)
    expect(mocks.submitProfileAndGoBody).toHaveBeenCalledTimes(1)

    const saving = mountView(createState({ isLoadingInit: true, isSaving: true, profileStep: 0 }))
    const navButtons = saving.findAll('button')
    expect(saving.get('[data-test="loading"]').attributes('data-active')).toBe('true')
    expect(navButtons.every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    expect(navButtons[1]!.attributes('aria-busy')).toBe('true')
    expect(navButtons[1]!.text()).toContain('下一步')
  })
})
