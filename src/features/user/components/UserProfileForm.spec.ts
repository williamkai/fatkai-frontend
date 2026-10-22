import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UpdateProfileData } from '../types'
import type { UseUserProfileReturn } from '../composables/useUserProfile'
import UserProfileForm from './UserProfileForm.vue'

const mocks = vi.hoisted(() => ({
  saveProfile: vi.fn(),
  useUserProfile: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    user: {
      username: 'william',
    },
  }),
}))

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: 'bottom',
    pickerPopperOptions: {},
  }),
}))

vi.mock('../composables/useUserProfile', () => ({
  useUserProfile: mocks.useUserProfile,
}))

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function createProfileForm(): UpdateProfileData {
  return reactive({
    nickname: '威廉',
    purpose: 'maintain_health',
    gender: 'M',
    birthday: '1990-01-01',
    carbs_ratio: 50,
    protein_ratio: 20,
    fat_ratio: 30,
    goal_type: 'maintain',
    calorie_offset: 0,
    target_weight_kg: 70,
  })
}

function createProfileState(): UseUserProfileReturn {
  return {
    isLoadingProfile: ref(false),
    isSavingProfile: ref(false),
    profileForm: createProfileForm(),
    fetchProfile: vi.fn(async (): Promise<void> => undefined),
    updateProfile: vi.fn(async () => null),
    saveProfile: mocks.saveProfile,
  }
}

function mountForm(state: UseUserProfileReturn) {
  mocks.useUserProfile.mockReturnValue(state)
  return mount(UserProfileForm, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        BaseLoading: true,
        ElDatePicker: true,
        ElForm: PassthroughStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElInput: true,
        ElInputNumber: true,
        ElOption: true,
        ElSelect: true,
        IEpCalendar: true,
      },
    },
  })
}

function findSaveButton(wrapper: ReturnType<typeof mountForm>): ReturnType<typeof wrapper.get> {
  const button = wrapper.findAll('button').find((item) => item.text().includes('儲存'))
  if (!button) throw new Error('Save button not found')
  return button
}

describe('UserProfileForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.saveProfile.mockResolvedValue(undefined)
  })

  it('F-C05：生日選擇器停用台北今天之後的日期', () => {
    const wrapper = mountForm(createProfileState())
    const picker = wrapper.findComponent({ name: 'ElDatePicker' })
    const disabledDate = (picker.vm.$attrs['disabled-date'] ?? picker.vm.$attrs.disabledDate) as (
      d: Date,
    ) => boolean
    expect(typeof disabledDate).toBe('function')
    expect(disabledDate(new Date(2999, 0, 1))).toBe(true)
    expect(disabledDate(new Date(2000, 0, 1))).toBe(false)
  })

  it('顯示登入帳號、目標提示與有效 macros 總和', () => {
    const wrapper = mountForm(createProfileState())

    expect(wrapper.text()).toContain('帳號不可修改')
    expect(wrapper.text()).toContain('維持通常建議設定 0')
    expect(wrapper.text()).toContain('當前總和: 100%')
  })

  it('macros 總和不正確時顯示可見警告，修正後隱藏', async () => {
    const state = createProfileState()
    state.profileForm.carbs_ratio = 40
    const wrapper = mountForm(state)
    const warning = wrapper.findAll('span').find((item) => item.text() === '請調整至 100% 才可儲存')
    if (!warning) throw new Error('Macro warning not found')

    expect(wrapper.text()).toContain('當前總和: 90%')
    expect(warning.attributes('style')).toBeUndefined()

    state.profileForm.carbs_ratio = 50
    await wrapper.vm.$nextTick()
    expect(warning.attributes('style')).toContain('display: none')
  })

  it('儲存按鈕委派 Composable，saving 時停用並顯示進度', async () => {
    const state = createProfileState()
    const wrapper = mountForm(state)

    await findSaveButton(wrapper).trigger('click')
    expect(state.saveProfile).toHaveBeenCalledTimes(1)

    state.isSavingProfile.value = true
    await wrapper.vm.$nextTick()
    const savingButton = findSaveButton(wrapper)
    expect(savingButton.text()).toBe('儲存中...')
    expect(savingButton.attributes('disabled')).toBeDefined()
  })
  it('限制暱稱長度與熱量缺口，營養素總和不顯示浮點長小數', () => {
    const state = createProfileState()
    state.profileForm.carbs_ratio = 0.1
    state.profileForm.protein_ratio = 0.2
    state.profileForm.fat_ratio = 0
    const wrapper = mountForm(state)
    expect(wrapper.text()).toContain('當前總和: 0.3%')
    expect(wrapper.text()).not.toContain('0.30000000000000004')
    const nickname = wrapper
      .findAll('el-input-stub')
      .find((item) => item.attributes('placeholder') === '系統中顯示的名稱')
    expect(nickname?.attributes('maxlength')).toBe('50')
    const offset = wrapper
      .findAll('el-input-number-stub')
      .find((item) => item.attributes('step') === '50')
    expect(offset?.attributes('min')).toBe('-2000')
    expect(offset?.attributes('max')).toBe('2000')
  })
})
