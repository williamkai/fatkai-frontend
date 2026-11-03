import type { Ref } from 'vue'

export interface UseNowTickerReturn {
  now: Ref<number>
}

export function useNowTicker(): UseNowTickerReturn {
  const now = ref(Date.now())
  const timer = setInterval(() => {
    now.value = Date.now()
  }, 1000)
  onUnmounted(() => clearInterval(timer))
  return { now }
}
