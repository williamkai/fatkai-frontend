import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import OnboardingSyncPreferenceView from './OnboardingSyncPreferenceView.vue'

const mocks = vi.hoisted(() => ({
  finish: vi.fn(),
  setSyncEnabledBodyMetric: vi.fn(),
  setSyncEnabledFinance: vi.fn(),
}))

vi.mock('../composables/useSyncPreferenceOnboarding', () => ({
  useSyncPreferenceOnboarding: () => ({
    modules: [
      {
        code: SystemModuleCode.BODY_METRIC,
        label: '體態紀錄模組',
        hasModulePermission: ref(true),
        isSyncEnabled: ref(true),
        setSyncEnabled: mocks.setSyncEnabledBodyMetric,
      },
      {
        code: SystemModuleCode.DIET_LOG,
        label: '飲食紀錄模組',
        hasModulePermission: ref(true),
        isSyncEnabled: ref(false),
        setSyncEnabled: vi.fn(),
      },
      {
        code: SystemModuleCode.WORKOUT_LOG,
        label: '健身紀錄模組',
        hasModulePermission: ref(true),
        isSyncEnabled: ref(false),
        setSyncEnabled: vi.fn(),
      },
      {
        code: SystemModuleCode.FINANCE,
        label: '記帳理財模組',
        hasModulePermission: ref(false),
        isSyncEnabled: ref(false),
        setSyncEnabled: mocks.setSyncEnabledFinance,
      },
    ],
    finish: mocks.finish,
  }),
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('article', slots.default?.())
  },
})

const ElSwitchStub = defineComponent({
  name: 'ElSwitch',
  props: { modelValue: Boolean, disabled: Boolean },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-test': 'switch',
        'data-value': String(props.modelValue),
        disabled: props.disabled,
        onClick: () => emit('update:modelValue', !props.modelValue),
      })
  },
})

function mountView() {
  return mount(OnboardingSyncPreferenceView, {
    global: { stubs: { BaseCard: BaseCardStub, ElSwitch: ElSwitchStub } },
  })
}

describe('OnboardingSyncPreferenceView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('列出 4 個模組名稱與說明，沒有權限的模組開關被 disable 並顯示提示', () => {
    const wrapper = mountView()

    expect(wrapper.text()).toContain('體態紀錄模組')
    expect(wrapper.text()).toContain('飲食紀錄模組')
    expect(wrapper.text()).toContain('健身紀錄模組')
    expect(wrapper.text()).toContain('記帳理財模組')
    expect(wrapper.text()).toContain('需先申請此模組權限才能開啟同步')
    const notice = wrapper.find('[data-test="local-only-notice"]')
    expect(notice.exists()).toBe(true)
    expect(notice.text()).toContain('目前沒有備份功能')
    expect(notice.text()).toContain('教練看不到')
    expect(notice.text()).toContain('自訂食物與自訂動作仍會以公開項目上傳')
    expect(notice.text()).toContain('綜合分析可能不完整')

    const switches = wrapper.findAll('[data-test="switch"]')
    expect(switches).toHaveLength(4)
    expect(switches[3]?.attributes('disabled')).toBeDefined()
  })

  it('切換開關會呼叫對應模組的 setSyncEnabled', async () => {
    const wrapper = mountView()

    await wrapper.findAll('[data-test="switch"]')[0]?.trigger('click')

    expect(mocks.setSyncEnabledBodyMetric).toHaveBeenCalledWith(false)
  })

  it('完成設定按鈕呼叫 finish', async () => {
    const wrapper = mountView()

    await wrapper.get('button.bg-indigo-600').trigger('click')

    expect(mocks.finish).toHaveBeenCalledTimes(1)
  })
})
