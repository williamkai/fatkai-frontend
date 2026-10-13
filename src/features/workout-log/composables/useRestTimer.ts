import type { RestAlertMode } from './useRestAlertPreference'
import { notifyRestComplete } from '../utils/restAlertNotify'

const DEFAULT_REST_SECONDS = 90

export interface UseRestTimerOptions {
  getAlertMode?: () => RestAlertMode
}

export interface UseRestTimerReturn {
  isRunning: Ref<boolean>
  timeLeft: Ref<number>
  formattedTime: ComputedRef<string>
  progress: ComputedRef<number>
  totalTime: Ref<number>
  startRest: (seconds?: number) => void
  stopRest: () => void
  addTime: (seconds: number) => void
}

export function useRestTimer(options: UseRestTimerOptions = {}): UseRestTimerReturn {
  const { getAlertMode } = options
  const isRunning = ref(false)
  const timeLeft = ref(0)
  const totalTime = ref(DEFAULT_REST_SECONDS)
  let intervalId: number | null = null
  let endAt = 0

  const formattedTime = computed(() => {
    const m = Math.floor(timeLeft.value / 60)
      .toString()
      .padStart(2, '0')
    const s = (timeLeft.value % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  })

  const progress = computed(() => {
    if (totalTime.value === 0) return 0
    return ((totalTime.value - timeLeft.value) / totalTime.value) * 100
  })

  const syncTimeLeft = (): void => {
    if (!isRunning.value) return
    timeLeft.value = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
    if (timeLeft.value === 0) {
      stopRest()
      notifyRestComplete(getAlertMode?.() ?? 'both')
    }
  }

  const startRest = (seconds: number = DEFAULT_REST_SECONDS): void => {
    stopRest()
    if (!Number.isFinite(seconds) || seconds <= 0) {
      totalTime.value = 0
      timeLeft.value = 0
      return
    }
    const normalizedSeconds = Math.ceil(seconds)
    totalTime.value = normalizedSeconds
    timeLeft.value = normalizedSeconds
    isRunning.value = true
    endAt = Date.now() + normalizedSeconds * 1000
    intervalId = window.setInterval(syncTimeLeft, 1000)
  }

  const stopRest = (): void => {
    if (intervalId) {
      clearInterval(intervalId)
      intervalId = null
    }
    isRunning.value = false
  }

  const addTime = (seconds: number): void => {
    if (!isRunning.value || !Number.isFinite(seconds)) return
    endAt = Math.max(Date.now(), endAt + seconds * 1000)
    timeLeft.value = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
    totalTime.value = Math.max(0, totalTime.value + seconds)
  }

  document.addEventListener('visibilitychange', syncTimeLeft)
  onBeforeUnmount(() => {
    stopRest()
    document.removeEventListener('visibilitychange', syncTimeLeft)
  })

  return {
    isRunning,
    timeLeft,
    formattedTime,
    progress,
    totalTime,
    startRest,
    stopRest,
    addTime,
  }
}
