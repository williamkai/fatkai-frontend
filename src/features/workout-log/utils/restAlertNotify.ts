import type { RestAlertMode } from '../composables/useRestAlertPreference'
import { buildVibratePattern } from './restAlertPattern'
import { playRestBeep } from './restAlertSound'

function triggerVibrate(): void {
  if (navigator.vibrate) {
    navigator.vibrate(buildVibratePattern())
  }
}

/** 依使用者偏好觸發組休結束提醒 */
export function notifyRestComplete(mode: RestAlertMode): void {
  if (mode === 'off') return
  if (mode === 'vibrate' || mode === 'both') {
    triggerVibrate()
  }
  if (mode === 'sound' || mode === 'both') {
    void playRestBeep()
  }
}
