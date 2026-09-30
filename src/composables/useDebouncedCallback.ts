export interface UseDebouncedCallbackOptions {
  delayMs?: number
}

export interface UseDebouncedCallbackReturn {
  /** 取消前一次並延遲執行 */
  schedule: () => void
  /**
   * 取消 pending 並「在目前這個同步回合結束時」執行一次：同一個手勢在同一回合內多次呼叫（例如清除按鈕
   * 同時觸發 update:keyword 與 search 兩個事件）只會查詢一次，且查詢讀到的是回合結束時的最新狀態（L-005）。
   */
  flush: () => void
  /** 只取消 pending，不執行 */
  cancel: () => void
}

export function useDebouncedCallback(
  callback: () => void,
  options?: UseDebouncedCallbackOptions,
): UseDebouncedCallbackReturn {
  const delayMs = options?.delayMs ?? 500
  let timer: ReturnType<typeof setTimeout> | null = null

  const cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  const schedule = (): void => {
    cancel()
    timer = setTimeout(() => {
      timer = null
      callback()
    }, delayMs)
  }

  let flushQueued = false
  const flush = (): void => {
    cancel()
    if (flushQueued) return
    flushQueued = true
    queueMicrotask(() => {
      flushQueued = false
      callback()
    })
  }

  onBeforeUnmount(cancel)

  return { schedule, flush, cancel }
}
