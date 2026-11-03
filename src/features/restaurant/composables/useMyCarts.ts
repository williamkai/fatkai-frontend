import type { Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { restaurantCartAPI } from '../api'
import type { MyCartsRead } from '../types'
import { cartRemainingMs } from '../utils/cart'

export interface UseMyCartsReturn {
  data: Ref<MyCartsRead | null>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
}

export function useMyCarts(now: Ref<number>, options: { silent?: boolean } = {}): UseMyCartsReturn {
  const data = ref<MyCartsRead | null>(null)
  const isLoading = ref(false)
  const loadError = ref(false)
  const expired = new Set<string>()
  let generation = 0
  let disposed = false

  const fetchData = async (): Promise<void> => {
    const current = ++generation
    isLoading.value = true
    try {
      const response = await restaurantCartAPI.listMine()
      if (disposed || current !== generation) return
      if (response.result) {
        data.value = response.data
        loadError.value = false
      } else {
        loadError.value = true
        if (!options.silent) ElMessage.error(response.message || '讀取購物車失敗')
      }
    } catch (error: unknown) {
      if (disposed || current !== generation) return
      loadError.value = true
      if (error instanceof AppError) {
        if (!options.silent) showComposableApiErrorToast(error, '讀取購物車失敗')
      } else {
        console.error('讀取購物車失敗', error)
        if (!options.silent) ElMessage.error('讀取購物車失敗')
      }
    } finally {
      if (!disposed && current === generation) isLoading.value = false
    }
  }

  watch([now, data], () => {
    const due =
      data.value?.carts.filter((cart) => {
        const key = `${cart.id}:${cart.expires_at}`
        if (cartRemainingMs(cart.expires_at, now.value) > 0 || expired.has(key)) return false
        expired.add(key)
        return true
      }) ?? []
    if (due.length > 0) void fetchData()
  })
  onMounted(() => {
    void fetchData()
  })
  onUnmounted(() => {
    disposed = true
    generation += 1
  })
  return { data, isLoading, loadError, fetchData }
}
