import { beforeEach, describe, expect, it, vi } from 'vitest'
import { notifyRestComplete } from './restAlertNotify'

const mocks = vi.hoisted(() => ({
  buildVibratePattern: vi.fn(() => [250, 200, 250]),
  playRestBeep: vi.fn(),
  vibrate: vi.fn(),
}))

vi.mock('./restAlertPattern', () => ({
  buildVibratePattern: mocks.buildVibratePattern,
}))

vi.mock('./restAlertSound', () => ({
  playRestBeep: mocks.playRestBeep,
}))

describe('notifyRestComplete', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: mocks.vibrate,
    })
  })

  it.each([
    ['off', 0, 0],
    ['vibrate', 1, 0],
    ['sound', 0, 1],
    ['both', 1, 1],
  ] as const)('%s 模式依偏好觸發提醒', (mode, vibrateCalls, soundCalls) => {
    notifyRestComplete(mode)

    expect(mocks.vibrate).toHaveBeenCalledTimes(vibrateCalls)
    expect(mocks.playRestBeep).toHaveBeenCalledTimes(soundCalls)
    if (vibrateCalls > 0) {
      expect(mocks.vibrate).toHaveBeenCalledWith([250, 200, 250])
    }
  })

  it('瀏覽器不支援 vibrate 時不影響 sound', () => {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: undefined,
    })

    expect(() => notifyRestComplete('both')).not.toThrow()
    expect(mocks.playRestBeep).toHaveBeenCalledTimes(1)
  })
})
