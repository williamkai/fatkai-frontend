import type { Ref } from 'vue'

import { POLL_BACKOFF_AFTER_MS, POLL_BACKOFF_INTERVAL_MS, POLL_INTERVAL_MS } from '../constants'

export interface UseImageTransformPollerReturn {
  isPolling: Ref<boolean>
  start: () => void
  stop: () => void
  /** 輪詢中立刻補跑一次（手動重新整理用），不重設退避計時；未在輪詢時不做事 */
  runNow: () => Promise<void>
}

/**
 * 轉換 Job 的輪詢排程：`tick` 回傳 true 表示還要繼續、false 表示停止（全部已結束或出錯）。
 * - 前 30 秒每 5 秒一次，之後退避到 25 秒（見 constants.ts）。
 * - 頁面隱藏時暫停，回到頁面立即補跑一次再繼續；元件卸載時停止。
 * - 用 setTimeout 串接（上一次 tick 結束才排下一次），不會因為慢回應而重疊請求。
 */
export function useImageTransformPoller(
  tick: () => Promise<boolean>,
): UseImageTransformPollerReturn {
  const isPolling = ref(false)
  let timer: ReturnType<typeof setTimeout> | null = null
  let isTicking = false
  let startedAt = 0

  const clearTimer = (): void => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  const nextDelay = (): number =>
    Date.now() - startedAt < POLL_BACKOFF_AFTER_MS ? POLL_INTERVAL_MS : POLL_BACKOFF_INTERVAL_MS

  const schedule = (): void => {
    clearTimer()
    // 隱藏中不排程，等 visibilitychange 回來再跑
    if (!isPolling.value || document.hidden) return
    timer = setTimeout(() => {
      timer = null
      void run()
    }, nextDelay())
  }

  const run = async (): Promise<void> => {
    if (!isPolling.value || isTicking || document.hidden) return
    isTicking = true
    let shouldContinue = false
    try {
      shouldContinue = await tick()
    } finally {
      isTicking = false
    }
    if (!isPolling.value) return
    if (shouldContinue) schedule()
    else stop()
  }

  const start = (): void => {
    if (isPolling.value) return
    isPolling.value = true
    startedAt = Date.now()
    schedule()
  }

  const stop = (): void => {
    isPolling.value = false
    clearTimer()
  }

  const runNow = async (): Promise<void> => {
    if (!isPolling.value) return
    clearTimer()
    await run()
  }

  const onVisibilityChange = (): void => {
    if (!isPolling.value) return
    if (document.hidden) {
      clearTimer()
    } else if (!timer) {
      void run()
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange)

  onUnmounted(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { isPolling, start, stop, runNow }
}
