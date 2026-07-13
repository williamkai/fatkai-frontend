export interface UseDebouncedCallbackOptions {
  delayMs?: number
}

export interface UseDebouncedCallbackReturn {
  /** 取消前一次並延遲執行 */
  schedule: () => void
  /** 取消 pending 並立刻執行 */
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

  const flush = (): void => {
    cancel()
    callback()
  }

  onBeforeUnmount(cancel)

  return { schedule, flush, cancel }
}
