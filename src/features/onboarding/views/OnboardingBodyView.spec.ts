import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ActivityLevel } from '@/features/body-metric/types'
import type { UseOnboardingBodyStepReturn } from '../composables/useOnboardingWizard'
import OnboardingBodyView from './OnboardingBodyView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(() => Promise.resolve()),
  submitBodyAndGoHome: vi.fn(() => Promise.resolve()),
  useOnboardingBodyStep: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('../composables/useOnboardingWizard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../composables/useOnboardingWizard')>()
  return {
    ...actual,
    useOnboardingBodyStep: mocks.useOnboardingBodyStep,
  }
})

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: ref('bottom'),
    pickerPopperOptions: {},
  }),
}))

const PassThroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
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

function createState(isSubmitting = false): UseOnboardingBodyStepReturn {
  return {
    activityOptions: [
      {
        desc: '每週 3-5 天',
        label: '中度活動',
        value: ActivityLevel.MODERATE,
      },
    ],
    bodyForm: reactive({
      activity_level: undefined,
      body_fat: undefined,
      height: undefined,
      record_date: '2026-07-25',
      weight: 0,
    }),
    isSubmitting: ref(isSubmitting),
    submitBodyAndGoHome: mocks.submitBodyAndGoHome,
  }
}

function mountView(state: UseOnboardingBodyStepReturn) {
  mocks.useOnboardingBodyStep.mockReturnValue(state)
  return mount(OnboardingBodyView, {
    global: {
      stubs: {
        BaseCard: PassThroughStub,
        ElDatePicker: fieldStub('ElDatePicker'),
        ElIcon: true,
        ElInputNumber: fieldStub('ElInputNumber'),
        ElOption: true,
        ElSelect: fieldStub('ElSelect', 'select'),
      },
    },
  })
}

describe('OnboardingBodyView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('日期、體重、身高、體脂與活動量欄位都有穩定 label/name contract', () => {
    const state = createState()
    const wrapper = mountView(state)

    expect(wrapper.get('[name="record_date"]').attributes('aria-label')).toBe('紀錄日期')
    expect(wrapper.get('[name="weight"]').attributes('aria-label')).toBe('體重（公斤）')
    expect(wrapper.get('[name="height"]').attributes('aria-label')).toBe('身高（公分）')
    expect(wrapper.get('[name="body_fat"]').attributes('aria-label')).toBe('體脂率（百分比）')
    expect(wrapper.get('[name="activity_level"]').attributes('aria-label')).toBe('活動量')
    expect(state.activityOptions[0]?.label).toBe('中度活動')
  })

  it('返回與完成分別交給 router/composable，送出中禁用並標示 primary busy', async () => {
    const readyWrapper = mountView(createState())
    const readyButtons = readyWrapper.findAll('button')

    await readyButtons[0]!.trigger('click')
    await readyButtons[1]!.trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingProfile' })
    expect(mocks.submitBodyAndGoHome).toHaveBeenCalledTimes(1)

    const loadingWrapper = mountView(createState(true))
    const loadingButtons = loadingWrapper.findAll('button')
    expect(loadingButtons.every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    expect(loadingButtons[1]!.attributes('aria-busy')).toBe('true')
    expect(loadingButtons[1]!.text()).toContain('建立中')
  })
})
