import type { Ref } from 'vue'

import { todayTpeYmd } from '@/core/utils/date'

export interface UseReactiveTodayReturn {
  today: Ref<string>
}

/**
 * 提供會定期刷新的Asia/Taipei 曆日字串（YYYY-MM-DD），供長駐頁面（月曆等）判斷「今天」用。
 * 純 `todayTpeYmd()` 常數只在元件建立當下算一次，跨午夜後會失準。
 */
export function useReactiveToday(refreshIntervalMs: number = 60_000): UseReactiveTodayReturn {
  const today = ref(todayTpeYmd())

  const timer = setInterval(() => {
    today.value = todayTpeYmd()
  }, refreshIntervalMs)

  onUnmounted(() => {
    clearInterval(timer)
  })

  return { today }
}
