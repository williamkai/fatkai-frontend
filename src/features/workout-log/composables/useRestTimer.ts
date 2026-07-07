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

  const startRest = (seconds: number = DEFAULT_REST_SECONDS) => {
    stopRest()
    totalTime.value = seconds
    timeLeft.value = seconds
    isRunning.value = true

    intervalId = window.setInterval(() => {
      timeLeft.value--
      if (timeLeft.value <= 0) {
        stopRest()
        const mode = getAlertMode?.() ?? 'both'
        notifyRestComplete(mode)
      }
    }, 1000)
  }

  const stopRest = () => {
    if (intervalId) {
      clearInterval(intervalId)
      intervalId = null
    }
    isRunning.value = false
  }

  const addTime = (seconds: number) => {
    if (!isRunning.value) return
    timeLeft.value = Math.max(0, timeLeft.value + seconds)
    totalTime.value = Math.max(0, totalTime.value + seconds)
  }

  onBeforeUnmount(() => {
    stopRest()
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
