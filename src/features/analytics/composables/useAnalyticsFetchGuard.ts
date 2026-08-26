import { type AsyncGuardResult } from '@/composables/useAsyncGuard'

export interface UseAnalyticsFetchGuardReturn {
  /**
   * 收斂 `useAnalyticsDiet.ts`／`useAnalyticsWorkout.ts`／`useAnalyticsInsights.ts` 三處重複的
   * 「`let current = true` + `guard.run(fn)` + `if (current) { 收尾 loading／hasFetched }`」樣板
   * （見 L-ANALYTICS-01 code review）：`fn()` 透過內部的 `useAsyncGuard()` 執行，只有在這次呼叫
   * 仍是最新一次（`result.ok`，或 `fn()` 拋出例外但尚未被更新一次呼叫取代）時才呼叫 `onSettle()`
   * 收尾 loading／hasFetched 等狀態，避免較舊那次呼叫的收尾動作蓋掉較新那次還在進行中的狀態。
   * 回傳值與 `useAsyncGuard().run()` 相同，呼叫端仍可用 `result.ok`／`result.value` 判斷。
   */
  run: <T>(fn: () => Promise<T>, onSettle: () => void) => Promise<AsyncGuardResult<T>>
}

export function useAnalyticsFetchGuard(): UseAnalyticsFetchGuardReturn {
  const guard = useAsyncGuard()

  const run = async <T>(
    fn: () => Promise<T>,
    onSettle: () => void,
  ): Promise<AsyncGuardResult<T>> => {
    let current = true
    try {
      const result = await guard.run(fn)
      current = result.ok
      return result
    } finally {
      if (current) onSettle()
    }
  }

  return { run }
}
