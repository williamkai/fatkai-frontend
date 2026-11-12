import type { Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast, showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { shopOrderAPI } from '../api'
import type { OrderDetailRead } from '../types'
import { isShopNotFound, shopErrorMessage, unwrapShopResponse } from '../utils/checkoutErrors'

export interface UseShopOrderDetailReturn {
  order: Ref<OrderDetailRead | null>
  isLoading: Ref<boolean>
  isCancelling: Ref<boolean>
  isNotFound: Ref<boolean>
  loadError: Ref<boolean>
  notice: Ref<string>
  reload: () => Promise<void>
  cancel: () => Promise<void>
}

export function useShopOrderDetail(): UseShopOrderDetailReturn {
  const route = useRoute()
  const order = ref<OrderDetailRead | null>(null)
  const isLoading = ref(false)
  const isCancelling = ref(false)
  const isNotFound = ref(false)
  const loadError = ref(false)
  const notice = ref('')
  let version = 0
  let active = true
  const reload = async (): Promise<void> => {
    const request = ++version
    notice.value = ''
    order.value = null
    isNotFound.value = false
    loadError.value = false
    isLoading.value = true
    const number = route.params.orderNumber
    if (typeof number !== 'string' || !number) {
      isNotFound.value = true
      isLoading.value = false
      return
    }
    try {
      const data = unwrapShopResponse(await shopOrderAPI.get(number))
      if (active && request === version) order.value = data
    } catch (error: unknown) {
      if (!active || request !== version) return
      if (isShopNotFound(error)) isNotFound.value = true
      else {
        loadError.value = true
        notice.value = shopErrorMessage(error, '訂單載入失敗，請重試。')
        showComposableApiErrorToast(error, notice.value)
      }
    } finally {
      if (active && request === version) isLoading.value = false
    }
  }
  const cancel = async (): Promise<void> => {
    if (isCancelling.value || order.value?.status !== 'pending_payment') return
    const number = order.value.order_number
    isCancelling.value = true
    try {
      await ElMessageBox.confirm('確定要取消此訂單嗎？', '取消訂單', {
        confirmButtonText: '取消訂單',
        cancelButtonText: '保留訂單',
        type: 'warning',
        distinguishCancelAndClose: true,
      })
    } catch (error: unknown) {
      isCancelling.value = false
      if (error !== 'cancel' && error !== 'close')
        showUnexpectedErrorToast(error, '無法開啟取消確認')
      return
    }
    if (!active || order.value?.order_number !== number) {
      isCancelling.value = false
      return
    }
    const request = version
    notice.value = ''
    try {
      const data = unwrapShopResponse(await shopOrderAPI.cancel(number))
      if (active && request === version) order.value = data
    } catch (error: unknown) {
      if (!active || request !== version) return
      if (error instanceof AppError && error.code === 'SHOP_ORDER_STATE_CONFLICT') {
        await reload()
        if (active)
          notice.value = loadError.value
            ? '訂單狀態已變更，請重新載入訂單確認。'
            : '訂單狀態已變更，已重新載入最新訂單。'
      } else if (isShopNotFound(error)) {
        order.value = null
        isNotFound.value = true
      } else {
        notice.value = shopErrorMessage(error, '取消訂單失敗，請稍後再試。')
        showComposableApiErrorToast(error, notice.value)
      }
    } finally {
      if (active) isCancelling.value = false
    }
  }
  watch(
    (): string | string[] | undefined => route.params.orderNumber,
    (): void => {
      notice.value = ''
      void reload()
    },
  )
  onMounted((): void => {
    void reload()
  })
  onUnmounted((): void => {
    active = false
    ++version
  })
  return { order, isLoading, isCancelling, isNotFound, loadError, notice, reload, cancel }
}
