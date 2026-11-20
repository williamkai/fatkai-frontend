import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  hasPendingShopCheckout,
  rememberPendingShopCheckout,
} from '@/core/utils/pendingShopCheckout'
import { ActivityLevel } from '@/features/body-metric/types'
import type { UserDetail } from '@/features/user/types'
import {
  useOnboardingBodyStep,
  useOnboardingProfileWizard,
  type UseOnboardingBodyStepReturn,
  type UseOnboardingProfileWizardReturn,
} from './useOnboardingWizard'

const mocks = vi.hoisted(() => ({
  applyUserDetailToAuthStore: vi.fn(),
  bodyCreate: vi.fn(),
  createDraft: vi.fn(),
  isLocalOnly: { value: false },
  readProfileSnapshot: vi.fn(),
  error: vi.fn(),
  getMe: vi.fn(),
  push: vi.fn(),
  refreshTokenIfSessionDriftedOnUserDetail: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  updateMe: vi.fn(),
  useDietGoalHints: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/features/user/api', () => ({
  userAPI: {
    getMe: mocks.getMe,
    updateMe: mocks.updateMe,
  },
}))

vi.mock('@/features/body-metric/api', () => ({
  bodyMetricAPI: {
    create: mocks.bodyCreate,
  },
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ isLocalOnly: mocks.isLocalOnly }),
}))

vi.mock('@/features/body-metric/offline/mirrorRepository', () => ({
  createDraft: mocks.createDraft,
}))

vi.mock('@/offline/storage/profileSnapshotCache', () => ({
  readProfileSnapshot: mocks.readProfileSnapshot,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { user_uuid: 'user-7' } }),
}))

vi.mock('@/features/user/composables/userDetailSession', () => ({
  applyUserDetailToAuthStore: mocks.applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail: mocks.refreshTokenIfSessionDriftedOnUserDetail,
}))

vi.mock('@/features/user/composables/useDietGoalHints', () => ({
  useDietGoalHints: mocks.useDietGoalHints,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  reject: (reason?: unknown) => void
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let reject: (reason?: unknown) => void = () => undefined
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    reject = rejectPromise
    resolve = resolvePromise
  })
  return { promise, reject, resolve }
}

function createUserDetail(overrides: Partial<UserDetail> = {}): UserDetail {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    email: 'william@example.com',
    is_active: true,
    role_name: 'user',
    active_modules: ['BODY_METRIC', 'DIET_LOG'],
    profile: {
      nickname: '威廉',
      purpose: '健康管理',
      gender: 'M',
      birthday: '1990-01-01',
      avatar_url: null,
      carbs_ratio: 50,
      protein_ratio: 20,
      fat_ratio: 30,
      goal_type: 'maintain',
      calorie_offset: 0,
      target_weight_kg: 70,
    },
    ...overrides,
  }
}

interface MountedProfileWizard {
  state: UseOnboardingProfileWizardReturn
  unmount: () => void
}

function mountProfileWizard(): MountedProfileWizard {
  let captured: UseOnboardingProfileWizardReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useOnboardingProfileWizard()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Profile wizard was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

interface MountedBodyStep {
  state: UseOnboardingBodyStepReturn
  unmount: () => void
}

function mountBodyStep(): MountedBodyStep {
  let captured: UseOnboardingBodyStepReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useOnboardingBodyStep()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Body step was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

function makeProfileValid(state: UseOnboardingProfileWizardReturn): void {
  state.profileForm.gender = 'M'
  state.profileForm.birthday = '1990-01-01'
  state.profileForm.goal_type = 'maintain'
  state.profileForm.calorie_offset = 0
  state.profileForm.target_weight_kg = 70
  state.profileForm.carbs_ratio = 50
  state.profileForm.protein_ratio = 20
  state.profileForm.fat_ratio = 30
}

describe('useOnboardingProfileWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getMe.mockResolvedValue({ result: false, data: null })
    mocks.push.mockResolvedValue(undefined)
    mocks.refreshTokenIfSessionDriftedOnUserDetail.mockResolvedValue(undefined)
    mocks.useDietGoalHints.mockReturnValue({
      targetWeightHint: computed(() => ''),
      calorieOffsetHint: computed(() => ''),
    })
  })

  it('載入既有 profile 時同步 session，並保留自訂目標與熱量調整值', async () => {
    const detail = createUserDetail({
      profile: {
        ...createUserDetail().profile!,
        carbs_ratio: 45,
        protein_ratio: 30,
        fat_ratio: 25,
        goal_type: 'cut',
        calorie_offset: 100,
        target_weight_kg: 65,
      },
    })
    mocks.getMe.mockResolvedValue({ result: true, data: detail })

    const { state, unmount } = mountProfileWizard()
    await flushPromises()

    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    expect(state.profileForm.goal_type).toBe('cut')
    expect(state.profileForm.calorie_offset).toBe(100)
    expect(state.profileForm.target_weight_kg).toBe(65)
    expect(state.selectedPresetId.value).toBe('custom')
    expect(state.goalDirectionWarning.value).toContain('仍可儲存')
    expect(state.isLoadingInit.value).toBe(false)
    unmount()
  })

  it('載入失敗時結束 loading 並交由共用錯誤回饋處理', async () => {
    const error = new Error('getMe failed')
    mocks.getMe.mockRejectedValue(error)

    const { state, unmount } = mountProfileWizard()
    await flushPromises()

    expect(state.isLoadingInit.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入個人資料失敗')
    unmount()
  })

  it('初始化請求完成前卸載時不再同步 session 或顯示晚到錯誤', async () => {
    const deferred = createDeferred<{ result: boolean; data: UserDetail }>()
    mocks.getMe.mockReturnValue(deferred.promise)
    const { unmount } = mountProfileWizard()

    unmount()
    deferred.resolve({ result: true, data: createUserDetail() })
    await flushPromises()

    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).not.toHaveBeenCalled()
    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('多步驗證會停在缺漏步驟，資料完整後才前進', async () => {
    const { state, unmount } = mountProfileWizard()
    await flushPromises()

    await expect(state.goNextProfileStep()).resolves.toBe(true)
    await expect(state.goNextProfileStep()).resolves.toBe(false)
    expect(state.profileStep.value).toBe(1)
    expect(mocks.warning).toHaveBeenLastCalledWith('請選擇性別')

    state.profileForm.gender = 'M'
    await expect(state.goNextProfileStep()).resolves.toBe(false)
    expect(state.profileStep.value).toBe(1)
    expect(mocks.warning).toHaveBeenLastCalledWith('請選擇生日')

    state.profileForm.birthday = '1990-01-01'
    await expect(state.goNextProfileStep()).resolves.toBe(true)
    await expect(state.goNextProfileStep()).resolves.toBe(false)
    expect(state.profileStep.value).toBe(2)
    expect(mocks.warning).toHaveBeenLastCalledWith('請填寫目標體重')
    unmount()
  })

  it('主動切換目標才套用建議 offset，macro preset 與 custom 狀態會同步', async () => {
    const { state, unmount } = mountProfileWizard()
    await flushPromises()

    state.setGoalType('bulk')
    expect(state.profileForm.calorie_offset).toBe(250)

    state.applyMacroPreset('low_carb')
    expect(state.profileForm).toMatchObject({
      carbs_ratio: 25,
      protein_ratio: 35,
      fat_ratio: 40,
    })
    expect(state.selectedPresetId.value).toBe('low_carb')

    state.profileForm.carbs_ratio = 26
    await nextTick()
    expect(state.selectedPresetId.value).toBe('custom')
    unmount()
  })

  it.each([
    {
      calorieOffset: null,
      expected: '請輸入每日熱量調整值',
      targetWeight: 70,
    },
    {
      calorieOffset: 12.5,
      expected: '每日熱量調整值必須是整數',
      targetWeight: 70,
    },
    {
      calorieOffset: 2001,
      expected: '每日熱量調整值請介於 -2000～2000 kcal',
      targetWeight: 70,
    },
    {
      calorieOffset: 0,
      expected: '請填寫目標體重',
      targetWeight: Number.NaN,
    },
    {
      calorieOffset: 0,
      expected: '目標體重請介於 20–300 kg',
      targetWeight: 301,
    },
  ])(
    '飲食目標步驟拒絕非法 offset／target weight：$expected',
    async ({ calorieOffset, expected, targetWeight }) => {
      const { state, unmount } = mountProfileWizard()
      await flushPromises()
      makeProfileValid(state)
      state.profileStep.value = 2
      // el-input-number 清空時會是 null；payload 型別不允許 null，故此處以斷言模擬 UI 狀態
      state.profileForm.calorie_offset = calorieOffset as number
      state.profileForm.target_weight_kg = targetWeight

      await expect(state.goNextProfileStep()).resolves.toBe(false)

      expect(mocks.warning).toHaveBeenLastCalledWith(expected)
      expect(state.profileStep.value).toBe(2)
      unmount()
    },
  )

  it('上一步在精靈內遞減，第一步則回到 Intro；非法 macro 送出定位到最後一步', async () => {
    const { state, unmount } = mountProfileWizard()
    await flushPromises()
    state.profileStep.value = 2

    state.goPrevProfileStep()
    expect(state.profileStep.value).toBe(1)

    state.profileStep.value = 0
    state.goPrevProfileStep()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingIntro' })

    makeProfileValid(state)
    state.profileForm.carbs_ratio = 10
    await state.submitProfileAndGoBody()
    expect(state.profileStep.value).toBe(3)
    expect(mocks.updateMe).not.toHaveBeenCalled()
    unmount()
  })

  it('有效 profile 送出期間忽略重複操作，成功後同步 session 並前往 Body step', async () => {
    const deferred = createDeferred<{ result: boolean; data: UserDetail }>()
    const detail = createUserDetail()
    mocks.updateMe.mockReturnValue(deferred.promise)
    const { state, unmount } = mountProfileWizard()
    await flushPromises()
    makeProfileValid(state)

    const first = state.submitProfileAndGoBody()
    const second = state.submitProfileAndGoBody()

    expect(state.isSaving.value).toBe(true)
    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    deferred.resolve({ result: true, data: detail })
    await Promise.all([first, second])

    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    expect(mocks.success).toHaveBeenCalledWith('基本資料已儲存')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'OnboardingBody' })
    expect(state.isSaving.value).toBe(false)
    unmount()
  })

  it.each([
    ['cut', 'lose_fat'],
    ['maintain', 'maintain_health'],
    ['bulk', 'gain_muscle'],
  ] as const)(
    '送出時依 goal_type=%s 自動推導 purpose=%s，不再單獨詢問使用目的',
    async (goalType, expectedPurpose) => {
      mocks.updateMe.mockResolvedValue({ result: true, data: createUserDetail() })
      const { state, unmount } = mountProfileWizard()
      await flushPromises()
      makeProfileValid(state)
      state.profileForm.goal_type = goalType

      await state.submitProfileAndGoBody()

      expect(mocks.updateMe).toHaveBeenCalledWith(
        expect.objectContaining({ purpose: expectedPurpose }),
      )
      unmount()
    },
  )

  it('profile API 回傳業務失敗時停留原頁並允許重試', async () => {
    mocks.updateMe.mockResolvedValue({
      result: false,
      data: null,
      message: 'Profile rejected',
    })
    const { state, unmount } = mountProfileWizard()
    await flushPromises()
    makeProfileValid(state)

    await state.submitProfileAndGoBody()

    expect(mocks.error).toHaveBeenCalledWith('Profile rejected')
    expect(mocks.push).not.toHaveBeenCalled()
    expect(state.isSaving.value).toBe(false)
    unmount()
  })

  it('profile 儲存完成前卸載時忽略晚到回應與 UI 副作用', async () => {
    const deferred = createDeferred<{ result: boolean; data: UserDetail }>()
    mocks.updateMe.mockReturnValue(deferred.promise)
    const { state, unmount } = mountProfileWizard()
    await flushPromises()
    makeProfileValid(state)

    const pending = state.submitProfileAndGoBody()
    unmount()
    deferred.resolve({ result: true, data: createUserDetail() })
    await pending

    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
  })
})

function makeBodyFormValid(state: UseOnboardingBodyStepReturn): void {
  state.bodyForm.weight = 70
  state.bodyForm.height = 175
  state.bodyForm.activity_level = ActivityLevel.MODERATE
}

describe('useOnboardingBodyStep', () => {
  afterEach((): void => {
    sessionStorage.clear()
  })
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.push.mockResolvedValue(undefined)
    mocks.isLocalOnly.value = false
    mocks.createDraft.mockResolvedValue({})
    mocks.readProfileSnapshot.mockResolvedValue({ gender: 'M', birthday: '1990-01-01' })
  })

  it('體態模組為 Local-Only 時只寫本機草稿，不呼叫 API，成功後前往首頁', async () => {
    mocks.isLocalOnly.value = true
    const { state, unmount } = mountBodyStep()
    makeBodyFormValid(state)

    await state.submitBodyAndGoHome()

    expect(mocks.bodyCreate).not.toHaveBeenCalled()
    expect(mocks.readProfileSnapshot).toHaveBeenCalledWith('user-7')
    expect(mocks.createDraft).toHaveBeenCalledWith(
      expect.objectContaining({ weight: 70, height: 175, activityLevel: ActivityLevel.MODERATE }),
      { gender: 'M', birthday: '1990-01-01' },
      expect.any(String),
    )
    expect(mocks.success).toHaveBeenCalledWith('體態資料已先存在本機')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
    unmount()
  })

  it.each([false, true])(
    '完成體態設定後返回待結帳並消費旗標（Local-Only=%s）',
    async (localOnly): Promise<void> => {
      rememberPendingShopCheckout()
      mocks.isLocalOnly.value = localOnly
      if (!localOnly) mocks.bodyCreate.mockResolvedValueOnce({ result: true })
      const { state, unmount } = mountBodyStep()
      makeBodyFormValid(state)
      await state.submitBodyAndGoHome()
      expect(mocks.push).toHaveBeenCalledWith({ path: '/shop/checkout' })
      expect(hasPendingShopCheckout()).toBe(false)
      unmount()
    },
  )

  it('體態設定失敗保留結帳旗標供重試', async (): Promise<void> => {
    rememberPendingShopCheckout()
    mocks.bodyCreate.mockResolvedValueOnce({ result: false, message: 'failed' })
    const { state, unmount } = mountBodyStep()
    makeBodyFormValid(state)
    await state.submitBodyAndGoHome()
    expect(mocks.push).not.toHaveBeenCalled()
    expect(hasPendingShopCheckout()).toBe(true)
    unmount()
  })

  it('Local-Only 寫入失敗後重試沿用同一個 client_uuid', async () => {
    mocks.isLocalOnly.value = true
    mocks.createDraft.mockRejectedValueOnce(new Error('idb'))
    const { state, unmount } = mountBodyStep()
    makeBodyFormValid(state)

    await state.submitBodyAndGoHome()
    await state.submitBodyAndGoHome()

    const uuids = mocks.createDraft.mock.calls.map((c) => c[2])
    expect(uuids[0]).toBe(uuids[1])
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledTimes(1)
    unmount()
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    '無效體重 %s 不送出 API',
    async (weight) => {
      const { state, unmount } = mountBodyStep()
      state.bodyForm.weight = weight

      await state.submitBodyAndGoHome()

      expect(mocks.warning).toHaveBeenCalledWith('請輸入有效體重')
      expect(mocks.bodyCreate).not.toHaveBeenCalled()
      unmount()
    },
  )

  it.each([undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    '體重有效但身高無效（%s）不送出 API：BMR 計算需要身高',
    async (height) => {
      const { state, unmount } = mountBodyStep()
      state.bodyForm.weight = 70
      state.bodyForm.height = height

      await state.submitBodyAndGoHome()

      expect(mocks.warning).toHaveBeenCalledWith('請輸入有效身高')
      expect(mocks.bodyCreate).not.toHaveBeenCalled()
      unmount()
    },
  )

  it('未選活動量不送出 API：BMR 計算需要活動量', async () => {
    const { state, unmount } = mountBodyStep()
    state.bodyForm.weight = 70
    state.bodyForm.height = 175

    await state.submitBodyAndGoHome()

    expect(mocks.warning).toHaveBeenCalledWith('請選擇活動量')
    expect(mocks.bodyCreate).not.toHaveBeenCalled()
    unmount()
  })

  it('送出期間忽略重複操作，成功後前往首頁', async () => {
    const deferred = createDeferred<{ result: boolean }>()
    mocks.bodyCreate.mockReturnValue(deferred.promise)
    const { state, unmount } = mountBodyStep()
    makeBodyFormValid(state)

    const first = state.submitBodyAndGoHome()
    const second = state.submitBodyAndGoHome()

    expect(state.isSubmitting.value).toBe(true)
    expect(mocks.bodyCreate).toHaveBeenCalledTimes(1)
    deferred.resolve({ result: true })
    await Promise.all([first, second])

    expect(mocks.success).toHaveBeenCalledWith('體態資料已建立')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'home' })
    expect(state.isSubmitting.value).toBe(false)
    unmount()
  })

  it('Body Metric API 業務失敗時停留原頁並允許重試', async () => {
    mocks.bodyCreate.mockResolvedValue({
      result: false,
      message: 'Body Metric rejected',
    })
    const { state, unmount } = mountBodyStep()
    makeBodyFormValid(state)

    await state.submitBodyAndGoHome()

    expect(mocks.error).toHaveBeenCalledWith('Body Metric rejected')
    expect(mocks.push).not.toHaveBeenCalled()
    expect(state.isSubmitting.value).toBe(false)
    unmount()
  })

  it('Body Metric transport 失敗交由共用 feedback，卸載後晚到失敗則不再提示', async () => {
    const error = new Error('body metric unavailable')
    mocks.bodyCreate.mockRejectedValueOnce(error)
    const first = mountBodyStep()
    makeBodyFormValid(first.state)

    await first.state.submitBodyAndGoHome()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '建立體態資料失敗')
    expect(first.state.isSubmitting.value).toBe(false)
    first.unmount()

    vi.clearAllMocks()
    const deferred = createDeferred<{ result: boolean }>()
    mocks.bodyCreate.mockReturnValueOnce(deferred.promise)
    const late = mountBodyStep()
    makeBodyFormValid(late.state)
    const pending = late.state.submitBodyAndGoHome()
    late.unmount()
    deferred.reject(error)
    await pending

    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
