import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import SessionHeader from './SessionHeader.vue'

function mountHeader(
  options: {
    isSubmitting?: boolean
    liveDuration?: number
    mode?: 'live' | 'manual' | 'edit'
  } = {},
): ReturnType<typeof mount> {
  return mount(SessionHeader, {
    props: {
      isSubmitting: options.isSubmitting ?? false,
      liveDuration: options.liveDuration ?? 3661,
      manualDate: '2026-07-25',
      mode: options.mode ?? 'live',
      totalSetCount: 3,
    },
    global: { stubs: { ElIcon: true } },
  })
}

describe('SessionHeader', () => {
  it('live 模式格式化長時間並顯示組數上限', () => {
    const wrapper = mountHeader()
    expect(wrapper.text()).toContain('Live Workout')
    expect(wrapper.text()).toContain('01:01:01')
    expect(wrapper.text()).toContain(`3/${WORKOUT_SETS_MAX_PER_SESSION} 組`)
  })

  it.each([
    ['manual', 'Manual Log', '完成'],
    ['edit', 'Editing', '更新'],
  ] as const)('%s 模式顯示日期與正確動作文字', (mode, label, action) => {
    const wrapper = mountHeader({ mode })
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).toContain('2026-07-25')
    expect(wrapper.text()).toContain(action)
  })

  it('close 與 submit 有正確語意；送出中按鈕 disabled', async () => {
    const wrapper = mountHeader({ isSubmitting: true })
    await wrapper.get('button[aria-label="關閉訓練編輯器"]').trigger('click')
    const submit = wrapper.findAll('button').find((button) => button.text() === '完成')

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(submit?.attributes()).toHaveProperty('disabled')
  })
})
