/**
 * 監聽 CSS media query 是否符合（螢幕寬度、輸入裝置、display-mode…），回傳響應式布林值。
 * 初始值在呼叫當下同步讀取；不支援 matchMedia 的環境一律回傳 false。
 */
import { onMounted, onUnmounted, ref, type Ref } from 'vue'

export function useMediaQuery(query: string): Ref<boolean> {
  const mediaQueryList = typeof window.matchMedia === 'function' ? window.matchMedia(query) : null
  const matches = ref(mediaQueryList?.matches ?? false)

  const handleChange = (event: MediaQueryListEvent): void => {
    matches.value = event.matches
  }

  onMounted(() => {
    mediaQueryList?.addEventListener('change', handleChange)
  })

  onUnmounted(() => {
    mediaQueryList?.removeEventListener('change', handleChange)
  })

  return matches
}
