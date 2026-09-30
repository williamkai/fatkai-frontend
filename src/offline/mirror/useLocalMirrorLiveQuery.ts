import { liveQuery, type Subscription } from 'dexie'
import { onMounted, onUnmounted, ref, watch, type Ref } from 'vue'

export interface UseLocalMirrorLiveQueryOptions<T> {
  /** 是否讀本機鏡像（通常是 `shouldReadLocalMirror`）；頁面開著時可能變動，變動時自動訂閱／退訂 */
  enabled: Readonly<Ref<boolean>>
  query: () => T | Promise<T>
  next: (value: T) => void
  /** 訂閱失敗時的 console 訊息 */
  errorMessage: string
  /** 訂閱失敗時給使用者的提示；預設「讀取本機資料失敗，請重新整理頁面後再試」（L-011） */
  errorToast?: string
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
export interface UseLocalMirrorLiveQueryReturn {
  /** 最近一次本機讀取失敗的錯誤；讀取成功後清除。讓 consumer 能區分「確實沒有資料」與「本機讀取失敗」 */
  error: Readonly<Ref<unknown>>
  /** 重新訂閱本機鏡像（例如使用者按「重試」）；會先清掉錯誤狀態 */
  retry: () => void
}

export function useLocalMirrorLiveQuery<T>(
  options: UseLocalMirrorLiveQueryOptions<T>,
): UseLocalMirrorLiveQueryReturn {
  let subscription: Subscription | null = null
  let isMounted = false
  const error = ref<unknown>(null)

  const subscribe = (): void => {
    if (subscription) return
    options.onSubscribe?.()
    subscription = liveQuery(options.query).subscribe({
      next: (value) => {
        error.value = null
        options.next(value)
      },
      error: (queryError: unknown) => {
        console.error(options.errorMessage, queryError)
        error.value = queryError
        // raw Dexie 錯誤不是 AppError，不會被既有 toast helper 顯示；這裡明確提示，否則畫面會永遠載入或顯示成空資料
        ElMessage.error(options.errorToast ?? '讀取本機資料失敗，請重新整理頁面後再試')
        // liveQuery 發生錯誤後訂閱即終止，清掉參照才能讓 retry() 重新訂閱
        subscription = null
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

  const retry = (): void => {
    error.value = null
    unsubscribe()
    if (isMounted && options.enabled.value) subscribe()
  }

  return { error, retry }
}
