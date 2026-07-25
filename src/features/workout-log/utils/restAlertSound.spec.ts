import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  REST_ALERT_GAP_MS,
  REST_ALERT_ON_MS,
  REST_ALERT_REPEAT,
  REST_ALERT_ROUND_MS,
} from './restAlertPattern'

interface AudioHarness {
  context: {
    createGain: ReturnType<typeof vi.fn>
    createOscillator: ReturnType<typeof vi.fn>
    currentTime: number
    destination: object
    resume: ReturnType<typeof vi.fn>
    state: AudioContextState
  }
  gain: {
    connect: ReturnType<typeof vi.fn>
    gain: {
      exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
      setValueAtTime: ReturnType<typeof vi.fn>
    }
  }
  oscillator: {
    connect: ReturnType<typeof vi.fn>
    frequency: { value: number }
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
    type: OscillatorType
  }
}

function installAudioContext(state: AudioContextState = 'running'): AudioHarness {
  const oscillator = {
    connect: vi.fn(),
    frequency: { value: 0 },
    start: vi.fn(),
    stop: vi.fn(),
    type: 'sine' as OscillatorType,
  }
  const gain = {
    connect: vi.fn(),
    gain: {
      exponentialRampToValueAtTime: vi.fn(),
      setValueAtTime: vi.fn(),
    },
  }
  const context = {
    createGain: vi.fn(() => gain),
    createOscillator: vi.fn(() => oscillator),
    currentTime: 10,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    state,
  }
  const AudioContextMock = vi.fn(function AudioContextMock() {
    return context
  })
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    value: AudioContextMock,
  })
  Object.defineProperty(window, 'webkitAudioContext', {
    configurable: true,
    value: undefined,
  })
  return { context, gain, oscillator }
}

describe('restAlertSound', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: undefined,
    })
    Object.defineProperty(window, 'webkitAudioContext', {
      configurable: true,
      value: undefined,
    })
  })

  it('不支援 Web Audio 時安靜返回', async () => {
    const { playRestBeep, unlockRestAlertAudio } = await import('./restAlertSound')

    await expect(unlockRestAlertAudio()).resolves.toBeUndefined()
    await expect(playRestBeep()).resolves.toBeUndefined()
  })

  it('unlock 僅在 suspended 時 resume，失敗會記錄警告但不拋出', async () => {
    const audio = installAudioContext('suspended')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { unlockRestAlertAudio } = await import('./restAlertSound')

    await unlockRestAlertAudio()
    expect(audio.context.resume).toHaveBeenCalledTimes(1)

    audio.context.resume.mockRejectedValueOnce(new Error('Blocked'))
    await expect(unlockRestAlertAudio()).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith('[restAlert] AudioContext resume 失敗', expect.any(Error))
  })

  it('依 pattern 排程每輪兩聲並重用同一 AudioContext', async () => {
    const audio = installAudioContext()
    const { playRestBeep } = await import('./restAlertSound')

    await playRestBeep()
    await playRestBeep()

    expect(audio.context.createOscillator).toHaveBeenCalledTimes(REST_ALERT_REPEAT * 4)
    expect(audio.oscillator.frequency.value).toBe(880)
    expect(audio.gain.gain.setValueAtTime).toHaveBeenCalledWith(0.4, 10)
    expect(audio.oscillator.start).toHaveBeenNthCalledWith(1, 10)
    expect(audio.oscillator.start).toHaveBeenNthCalledWith(
      2,
      10 + REST_ALERT_ON_MS / 1000 + REST_ALERT_GAP_MS / 1000,
    )
    expect(audio.oscillator.start).toHaveBeenNthCalledWith(3, 10 + REST_ALERT_ROUND_MS / 1000)
  })

  it('播放過程失敗時記錄警告而不中斷使用者流程', async () => {
    const audio = installAudioContext('suspended')
    audio.context.resume.mockRejectedValueOnce(new Error('Autoplay blocked'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { playRestBeep } = await import('./restAlertSound')

    await expect(playRestBeep()).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith('[restAlert] 播放嗶聲失敗', expect.any(Error))
  })
})
