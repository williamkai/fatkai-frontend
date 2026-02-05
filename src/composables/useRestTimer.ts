// src/composables/useRestTimer.ts
import { ref, computed } from 'vue'

// 預設休息時間 (秒)
const DEFAULT_REST_SECONDS = 90

export function useRestTimer() {
  const isRunning = ref(false)
  const timeLeft = ref(0)
  const totalTime = ref(DEFAULT_REST_SECONDS)
  let intervalId: number | null = null

  // 簡單的提示音 (可換成自己的音效檔)
  // const audio = new Audio('/beep.mp3')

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
    stopRest() // 先清除舊的
    totalTime.value = seconds
    timeLeft.value = seconds
    isRunning.value = true

    intervalId = window.setInterval(() => {
      timeLeft.value--
      if (timeLeft.value <= 0) {
        stopRest()
        // 可以在這裡播放聲音
        // audio.play()
        // 也可以震動手機
        if (navigator.vibrate) navigator.vibrate([200, 100, 200])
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
    timeLeft.value += seconds
    totalTime.value += seconds // 讓進度條不要跳動太詭異
  }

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
