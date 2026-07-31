import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { createApp, defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import SyncSettingsForm from './SyncSettingsForm.vue'

const ElSwitchStub = defineComponent({
  name: 'ElSwitch',
  props: { modelValue: Boolean },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-test': 'switch',
        'data-value': String(props.modelValue),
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
    localStorage.clear()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
  })

  it('顯示身體數據模組的同步開關，預設為開啟', () => {
    const wrapper = mountForm()

    expect(wrapper.text()).toContain('身體數據模組')
    expect(wrapper.get('[data-test="switch"]').attributes('data-value')).toBe('true')
  })

  it('切換開關會更新 syncSettings store', async () => {
    const wrapper = mountForm()
    const store = useSyncSettingsStore()

    await wrapper.get('[data-test="switch"]').trigger('click')

    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(false)
  })
})
