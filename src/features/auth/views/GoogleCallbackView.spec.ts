import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseGoogleCallbackFlowReturn } from '../composables/useGoogleCallbackFlow'
import GoogleCallbackView from './GoogleCallbackView.vue'

const mocks = vi.hoisted(() => ({
  useGoogleCallbackFlow: vi.fn(),
}))

vi.mock('../composables/useGoogleCallbackFlow', () => ({
  useGoogleCallbackFlow: mocks.useGoogleCallbackFlow,
}))

function createCallbackState(): UseGoogleCallbackFlowReturn {
  return {
    statusMessage: ref('正在完成 Google 登入…'),
    isError: ref(false),
  }
}

describe('GoogleCallbackView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('依 flow 狀態在 loading 與錯誤畫面間切換', async () => {
    const state = createCallbackState()
    mocks.useGoogleCallbackFlow.mockReturnValue(state)
    const wrapper = mount(GoogleCallbackView, {
      global: {
        stubs: {
          ElIcon: true,
          IEpCircleClose: true,
          IEpLoading: true,
        },
      },
    })

    expect(wrapper.text()).toContain('正在完成 Google 登入')
    expect(wrapper.text()).not.toContain('即將返回登入頁')

    state.isError.value = true
    state.statusMessage.value = 'Google 登入失敗，請重新嘗試'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Google 登入失敗')
    expect(wrapper.text()).toContain('即將返回登入頁')
  })
})
