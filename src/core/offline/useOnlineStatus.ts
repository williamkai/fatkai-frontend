/**
 * 監聽瀏覽器 online/offline 事件，供離線儲存/同步流程判斷當下是否該走離線路徑。
 */
import { onMounted, onUnmounted, ref, type Ref } from 'vue'

export interface UseOnlineStatusReturn {
  isOnline: Ref<boolean>
}

export function useOnlineStatus(): UseOnlineStatusReturn {
  const isOnline = ref(navigator.onLine)

  const handleOnline = (): void => {
    isOnline.value = true
  }
  const handleOffline = (): void => {
    isOnline.value = false
  }

  onMounted(() => {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
  })

  onUnmounted(() => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
  })

  return { isOnline }
}
