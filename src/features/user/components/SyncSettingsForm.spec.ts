import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp, defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import SyncSettingsForm from './SyncSettingsForm.vue'

const mocks = vi.hoisted(() => ({
  useBodyMetricSync: vi.fn(),
  useDietLogSync: vi.fn(),
  useWorkoutLogSync: vi.fn(),
}))

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))

// 這個表單只需要讓這幾個 sync composable 保持掛載（讓它們自己的 shouldUseOnlinePath watch 生效），
// 不使用它們的回傳值，測試這裡直接 mock 掉，避免真的走 Dexie/API。
vi.mock('@/features/body-metric/composables/useBodyMetricSync', () => ({
  useBodyMetricSync: mocks.useBodyMetricSync,
}))
vi.mock('@/features/diet-log/composables/useDietLogSync', () => ({
  useDietLogSync: mocks.useDietLogSync,
}))
vi.mock('@/features/workout-log/composables/useWorkoutLogSync', () => ({
  useWorkoutLogSync: mocks.useWorkoutLogSync,
}))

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

function mountForm() {
  return mount(SyncSettingsForm, {
    global: {
      stubs: { ElSwitch: ElSwitchStub },
    },
  })
}

describe('SyncSettingsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('顯示體態／飲食／健身三個模組的同步開關，體態預設開啟、飲食健身預設也開啟（未設定時 fallback true）', () => {
    const wrapper = mountForm()

    expect(wrapper.text()).toContain('身體數據模組')
    expect(wrapper.text()).toContain('飲食紀錄模組')
    expect(wrapper.text()).toContain('健身紀錄模組')
    const switches = wrapper.findAll('[data-test="switch"]')
    // 3 個可同步模組 + Finance，共 4 個開關
    expect(switches).toHaveLength(4)
    expect(switches[0]?.attributes('data-value')).toBe('true')
    expect(switches[1]?.attributes('data-value')).toBe('true')
    expect(switches[2]?.attributes('data-value')).toBe('true')
  })

  it('切換飲食紀錄開關會更新 syncSettings store', async () => {
    const wrapper = mountForm()
    const store = useSyncSettingsStore()

    await wrapper.findAll('[data-test="switch"]')[1]?.trigger('click')

    expect(store.isSyncEnabled(SystemModuleCode.DIET_LOG)).toBe(false)
  })

  it('切換健身紀錄開關會更新 syncSettings store', async () => {
    const wrapper = mountForm()
    const store = useSyncSettingsStore()

    await wrapper.findAll('[data-test="switch"]')[2]?.trigger('click')

    expect(store.isSyncEnabled(SystemModuleCode.WORKOUT_LOG)).toBe(false)
  })

  it('掛載表單時會保持三個模組的 sync composable 存活（讓各自的自動同步 watch 生效）', () => {
    mountForm()

    expect(mocks.useBodyMetricSync).toHaveBeenCalledTimes(1)
    expect(mocks.useDietLogSync).toHaveBeenCalledTimes(1)
    expect(mocks.useWorkoutLogSync).toHaveBeenCalledTimes(1)
  })
})
