import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RestAlertMode } from './useRestAlertPreference'
import { useRestTimer, type UseRestTimerReturn } from './useRestTimer'

const mocks = vi.hoisted(() => ({
  notifyRestComplete: vi.fn(),
}))

vi.mock('../utils/restAlertNotify', () => ({
  notifyRestComplete: mocks.notifyRestComplete,
}))

interface MountedRestTimer {
  state: UseRestTimerReturn
  unmount: () => void
}

function mountRestTimer(getAlertMode?: () => RestAlertMode): MountedRestTimer {
  let captured: UseRestTimerReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useRestTimer({ getAlertMode })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Rest Timer composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useRestTimer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('倒數期間更新格式與 progress，完成後停止並依偏好通知', () => {
    const state = mountRestTimer(() => 'sound')

    state.state.startRest(3)
    expect(state.state.formattedTime.value).toBe('00:03')
    expect(state.state.progress.value).toBe(0)

    vi.advanceTimersByTime(2000)
    expect(state.state.timeLeft.value).toBe(1)
    expect(state.state.progress.value).toBeCloseTo(66.67, 1)

    vi.advanceTimersByTime(1000)
    expect(state.state.timeLeft.value).toBe(0)
    expect(state.state.isRunning.value).toBe(false)
    expect(mocks.notifyRestComplete).toHaveBeenCalledWith('sound')
    state.unmount()
  })

  it('未提供偏好時使用 both，重新開始會清除舊 interval', () => {
    const state = mountRestTimer()
    state.state.startRest(10)
    vi.advanceTimersByTime(1000)
    state.state.startRest(2)

    vi.advanceTimersByTime(2000)

    expect(mocks.notifyRestComplete).toHaveBeenCalledTimes(1)
    expect(mocks.notifyRestComplete).toHaveBeenCalledWith('both')
    expect(state.state.timeLeft.value).toBe(0)
    state.unmount()
  })

  it('只在運行時增減時間，且不讓總時間或剩餘時間低於零', () => {
    const state = mountRestTimer()

    state.state.addTime(30)
    expect(state.state.timeLeft.value).toBe(0)

    state.state.startRest(10)
    state.state.addTime(5)
    expect(state.state.timeLeft.value).toBe(15)
    expect(state.state.totalTime.value).toBe(15)
    state.state.addTime(-30)
    expect(state.state.timeLeft.value).toBe(0)
    expect(state.state.totalTime.value).toBe(0)
    expect(state.state.progress.value).toBe(0)
    state.unmount()
  })

  it('S29：背景計時器未執行時，回到前景依實際時間校正並只提醒一次', () => {
    const timer = mountRestTimer()
    const start = Date.now()
    timer.state.startRest(90)
    vi.setSystemTime(start + 45000)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(timer.state.timeLeft.value).toBe(45)
    timer.state.addTime(30)
    vi.setSystemTime(start + 130000)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(timer.state.timeLeft.value).toBe(0)
    expect(timer.state.isRunning.value).toBe(false)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(mocks.notifyRestComplete).toHaveBeenCalledTimes(1)
    timer.unmount()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(mocks.notifyRestComplete).toHaveBeenCalledTimes(1)
  })

  it('stopRest 與卸載都會清除 interval，之後不再通知', () => {
    const stopped = mountRestTimer()
    stopped.state.startRest(2)
    stopped.state.stopRest()
    vi.advanceTimersByTime(3000)
    expect(mocks.notifyRestComplete).not.toHaveBeenCalled()
    stopped.unmount()

    const unmounted = mountRestTimer()
    unmounted.state.startRest(2)
    unmounted.unmount()
    vi.advanceTimersByTime(3000)
    expect(mocks.notifyRestComplete).not.toHaveBeenCalled()
  })

  it('拒絕零、負數與非有限秒數，並忽略非有限加時', () => {
    const state = mountRestTimer()

    state.state.startRest(0)
    expect(state.state.isRunning.value).toBe(false)
    state.state.startRest(-1)
    state.state.startRest(Number.NaN)
    expect(vi.getTimerCount()).toBe(0)

    state.state.startRest(1.2)
    expect(state.state.timeLeft.value).toBe(2)
    state.state.addTime(Number.POSITIVE_INFINITY)
    expect(state.state.timeLeft.value).toBe(2)
    state.unmount()
  })
})
