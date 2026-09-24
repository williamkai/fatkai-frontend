import { liveQuery, type Subscription } from 'dexie'
import { onMounted, onUnmounted, watch, type Ref } from 'vue'

export interface UseLocalMirrorLiveQueryOptions<T> {
  /** 是否讀本機鏡像（通常是 `shouldReadLocalMirror`）；頁面開著時可能變動，變動時自動訂閱／退訂 */
  enabled: Readonly<Ref<boolean>>
  query: () => T | Promise<T>
  next: (value: T) => void
  /** 訂閱失敗時的 console 訊息 */
  errorMessage: string
  /** 每次開始訂閱前執行（例如先種好系統分類） */
  onSubscribe?: () => void
  /** 頁面開著時從本機切回線上：本機訂閱已退訂，呼叫端在這裡補抓線上資料 */
  onDisabled?: () => void
}

/**
 * 依讀取模式管理本機鏡像的 liveQuery 訂閱（X-OPT-02）。原本各頁只在 mount 當下看一次模式，
 * 頁面開著時模式從線上變本機（例如 PWA 使用 `cloud` 偏好時伺服器斷線），畫面會改讀一份從沒訂閱過的空陣列；
 * 這裡改成監聽模式，切換時同步訂閱／退訂，並在切回線上時通知呼叫端補抓。
 */
export function useLocalMirrorLiveQuery<T>(options: UseLocalMirrorLiveQueryOptions<T>): void {
  let subscription: Subscription | null = null
  let isMounted = false

  const subscribe = (): void => {
    if (subscription) return
    options.onSubscribe?.()
    subscription = liveQuery(options.query).subscribe({
      next: options.next,
      error: (error: unknown) => {
        console.error(options.errorMessage, error)
      },
    })
  }

  const unsubscribe = (): void => {
    subscription?.unsubscribe()
    subscription = null
  }

  onMounted(() => {
    isMounted = true
    if (options.enabled.value) subscribe()
  })

  watch(options.enabled, (enabled) => {
    if (!isMounted) return
    if (enabled) {
      subscribe()
      return
    }
    unsubscribe()
    options.onDisabled?.()
  })

  onUnmounted(() => {
    isMounted = false
    unsubscribe()
  })
}
