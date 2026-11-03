import type { ComputedRef, Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { restaurantCartAPI } from '../api'
import type { CartRead, MyCartsRead } from '../types'
import { cartRemainingMs, findSessionCart, replaceSessionCart } from '../utils/cart'

export interface UseRestaurantSessionCartReturn {
  data: Ref<MyCartsRead | null>
  cart: ComputedRef<CartRead | null>
  isLoading: Ref<boolean>
  isSubmitting: Ref<boolean>
  controlVersion: Ref<number>
  loadError: Ref<boolean>
  expired: Ref<boolean>
  fetchData: () => Promise<void>
  setQuantity: (entryId: number, quantity: number) => Promise<boolean>
}

export function useRestaurantSessionCart(
  sessionId: Ref<number | null>,
  options: { now: Ref<number>; reloadMenu: () => Promise<void>; menuNotFound: Ref<boolean> },
): UseRestaurantSessionCartReturn {
  const data = ref<MyCartsRead | null>(null)
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const controlVersion = ref(0)
  const loadError = ref(false)
  const expired = ref(false)
  const processed = new Set<string>()
  let generation = 0
  let disposed = false
  const cart = computed<CartRead | null>(() => {
    if (sessionId.value === null) return null
    const found = findSessionCart(data.value, sessionId.value)
    return found && cartRemainingMs(found.expires_at, options.now.value) > 0 ? found : null
  })

  function report(error: unknown, message: string): void {
    if (error instanceof AppError) showComposableApiErrorToast(error, message)
    else {
      console.error(message, error)
      ElMessage.error(message)
    }
  }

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
        ElMessage.error(response.message || '讀取購物車失敗')
      }
    } catch (error: unknown) {
      if (disposed || current !== generation) return
      loadError.value = true
      report(error, '讀取購物車失敗')
    } finally {
      if (!disposed && current === generation) isLoading.value = false
    }
  }

  const setQuantity = async (entryId: number, quantity: number): Promise<boolean> => {
    const id = sessionId.value
    if (id === null || isSubmitting.value || isLoading.value || loadError.value || !data.value)
      return false
    isSubmitting.value = true
    ++generation
    try {
      const response = await restaurantCartAPI.setItemQuantity(id, entryId, { quantity })
      if (disposed || sessionId.value !== id) return false
      if (!response.result) {
        ElMessage.error(response.message || '更新購物車失敗')
        return false
      }
      data.value = replaceSessionCart(data.value, id, response.data)
      if (response.data && quantity > 0) expired.value = false
      await options.reloadMenu()
      return true
    } catch (error: unknown) {
      if (disposed || sessionId.value !== id) return false
      if (error instanceof AppError && error.status === 409) {
        if (!error.handled) report(error, '更新購物車失敗')
        await Promise.all([fetchData(), options.reloadMenu()])
      } else if (error instanceof AppError && error.status === 404) {
        await options.reloadMenu()
        if (!disposed && sessionId.value === id && !options.menuNotFound.value) {
          showComposableApiErrorToast(error, '更新購物車失敗')
          await fetchData()
        }
      } else report(error, '更新購物車失敗')
      return false
    } finally {
      if (!disposed) {
        controlVersion.value += 1
        isSubmitting.value = false
      }
    }
  }

  watch([options.now, data, sessionId, isSubmitting], () => {
    if (isSubmitting.value || sessionId.value === null) return
    const due =
      data.value?.carts.filter((current) => {
        const key = `${current.id}:${current.expires_at}`
        if (cartRemainingMs(current.expires_at, options.now.value) > 0 || processed.has(key))
          return false
        processed.add(key)
        return true
      }) ?? []
    if (due.length === 0) return
    if (due.some((current) => current.meal_session.id === sessionId.value)) expired.value = true
    void Promise.all([fetchData(), options.reloadMenu()])
  })
  watch(sessionId, () => {
    expired.value = false
  })
  onMounted(() => {
    void fetchData()
  })
  onUnmounted(() => {
    disposed = true
    generation += 1
  })
  return {
    data,
    cart,
    isLoading,
    isSubmitting,
    controlVersion,
    loadError,
    expired,
    fetchData,
    setQuantity,
  }
}
