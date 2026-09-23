/**
 * 偵測裝置是否以「已安裝 PWA」（standalone display-mode）執行，供 Local Mirror 相關判斷使用。
 * 見 docs/local-mirror-sync-design.md：「Which devices get a Local Mirror」——只有已安裝 PWA
 * 才需要本地鏡像／pull sync 的儲存與流量開銷，一般瀏覽器分頁維持既有的 API-primary 行為。
 */
import { onMounted, onUnmounted, ref, type Ref } from 'vue'

export interface UseIsPwaStandaloneReturn {
  isPwaStandalone: Ref<boolean>
}

const STANDALONE_QUERY = '(display-mode: standalone)'

/**
 * 非 hook 的純函式版本：供路由守衛（`router/navigationGuard.ts`）等不在元件情境內、不能呼叫
 * `onMounted` 的地方讀取單次快照值。
 */
export function isPwaStandaloneNow(): boolean {
  return window.matchMedia(STANDALONE_QUERY).matches
}

export function useIsPwaStandalone(): UseIsPwaStandaloneReturn {
  const mediaQuery = window.matchMedia(STANDALONE_QUERY)
  const isPwaStandalone = ref(mediaQuery.matches)

  const handleChange = (e: MediaQueryListEvent): void => {
    isPwaStandalone.value = e.matches
  }

  onMounted(() => {
    mediaQuery.addEventListener('change', handleChange)
  })

  onUnmounted(() => {
    mediaQuery.removeEventListener('change', handleChange)
  })

  return { isPwaStandalone }
}
