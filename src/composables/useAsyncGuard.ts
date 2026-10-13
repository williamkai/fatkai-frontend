export type AsyncGuardResult<T> = { ok: true; value: T } | { ok: false }

export interface UseAsyncGuardReturn {
  /**
   * 執行 fn()，只在「還是最新一次呼叫」且「元件尚未卸載」時回傳 `{ ok: true, value }`；
   * 過期或已卸載一律回傳 `{ ok: false }`，呼叫端據此決定要不要採用結果。
   * fn() 拋出例外時：已過期／已卸載就吞掉例外（等同 `{ ok: false }` 的語意，不會被誤判成
   * 真正的錯誤）；仍是最新一次就重新拋出，交由呼叫端自己的 catch 處理錯誤回饋。
   *
   * fn() 收到一個 `isStale()` callback，供內部有多階段／分頁迴圈、需要在還沒 resolve 前
   * 就提早中止的情境使用（例如 `fetchPaginatedRange` 的 `isStale` 選項）；一般單次 await
   * 的呼叫端可以忽略這個參數，不影響既有呼叫方式。
   */
  run: <T>(fn: (isStale: () => boolean) => Promise<T>) => Promise<AsyncGuardResult<T>>
  /**
   * 元件是否尚未卸載。**只檢查卸載，不比對 generation**——只適合用在整個流程只會呼叫一次
   * `run()`（例如 `onMounted` 內單次觸發、不會被同一元件重複呼叫）的多重 await 串接流程中途
   * 檢查點，例如 `await run(fn); if (!result.ok) return; await somethingElse(); if (!alive()) return`。
   * 若一個 fetch 函式可能被重複呼叫（例如篩選條件變動觸發重新查詢），不能用這個判斷「這次呼叫
   * 還是不是最新一次」——那種情況要看 `run()` 回傳的 `result.ok`，或在呼叫端自行以區域變數
   * 記住最後一次 `run()` 的結果是否仍是最新（見 `docs/code-review` 或既有遷移範例）。
   */
  alive: () => boolean
}

/**
 * 收斂「只採用最新一次非同步請求的結果、元件卸載後不再套用副作用」這段全站重複手刻的邏輯
 * （generation counter + isUnmounted 旗標）成一個介面。呼叫端不用再自己維護 `let gen = 0`／
 * `let isUnmounted = false`，也不會再發生忘記接 unmount 檢查的個案（見 F01：
 * `useCompleteRegistration.ts`（前身 `useEmailVerification.ts`）曾經只做了 generation 判斷、漏刻 unmount 檢查，導致使用者離開頁面
 * 後仍被背景計時器導回登入頁）。
 */
export function useAsyncGuard(): UseAsyncGuardReturn {
  let generation = 0
  let unmounted = false

  const alive = (id?: number): boolean => !unmounted && (id === undefined || id === generation)

  const run = async <T>(
    fn: (isStale: () => boolean) => Promise<T>,
  ): Promise<AsyncGuardResult<T>> => {
    const id = ++generation
    try {
      const value = await fn(() => !alive(id))
      if (!alive(id)) return { ok: false }
      return { ok: true, value }
    } catch (error) {
      if (!alive(id)) return { ok: false }
      throw error
    }
  }

  onUnmounted(() => {
    unmounted = true
  })

  return { run, alive: () => alive() }
}
