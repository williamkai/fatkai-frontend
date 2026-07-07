import {
  REST_ALERT_GAP_MS,
  REST_ALERT_ON_MS,
  REST_ALERT_REPEAT,
  REST_ALERT_ROUND_MS,
} from './restAlertPattern'

const BEEP_HZ = 880
const BEEP_GAIN = 0.4

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    const Ctx =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    audioContext = new Ctx()
  }
  return audioContext
}

function scheduleBeep(ctx: AudioContext, startAt: number, durationMs: number): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = BEEP_HZ
  osc.connect(gain)
  gain.connect(ctx.destination)
  const endAt = startAt + durationMs / 1000
  gain.gain.setValueAtTime(BEEP_GAIN, startAt)
  gain.gain.exponentialRampToValueAtTime(0.001, endAt)
  osc.start(startAt)
  osc.stop(endAt)
}

/** 使用者手勢時解鎖 AudioContext（autoplay 政策） */
export async function unlockRestAlertAudio(): Promise<void> {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume()
    } catch (err) {
      console.warn('[restAlert] AudioContext resume 失敗', err)
    }
  }
}

/** 播放重複嗶聲，節奏與 buildVibratePattern 一致（約 4–5 秒） */
export async function playRestBeep(): Promise<void> {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }
    let t = ctx.currentTime
    const gapSec = REST_ALERT_GAP_MS / 1000
    const roundSec = REST_ALERT_ROUND_MS / 1000
    for (let i = 0; i < REST_ALERT_REPEAT; i++) {
      scheduleBeep(ctx, t, REST_ALERT_ON_MS)
      scheduleBeep(ctx, t + REST_ALERT_ON_MS / 1000 + gapSec, REST_ALERT_ON_MS)
      t += roundSec
    }
  } catch (err) {
    console.warn('[restAlert] 播放嗶聲失敗', err)
  }
}
