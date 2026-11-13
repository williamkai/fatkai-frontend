import type { Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast, showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { shopOrderAPI } from '../api'
import type { OrderDetailRead, PaymentStartRead } from '../types'
import { isShopNotFound, shopErrorMessage, unwrapShopResponse } from '../utils/checkoutErrors'

export const PAYMENT_POLL_INTERVAL_MS = 3000
export const PAYMENT_POLL_MAX_ATTEMPTS = 10

export interface UseShopOrderDetailReturn {
  order: Ref<OrderDetailRead | null>
  isLoading: Ref<boolean>
  isCancelling: Ref<boolean>
  isStartingPayment: Ref<boolean>
  isConfirming: Ref<boolean>
  paymentForm: Ref<PaymentStartRead | null>
  isNotFound: Ref<boolean>
  loadError: Ref<boolean>
  notice: Ref<string>
  isPaymentSucceeded: Ref<boolean>
  reload: () => Promise<void>
  cancel: () => Promise<void>
  startPayment: () => Promise<void>
  paymentFormError: (message: string) => void
}

export function useShopOrderDetail(): UseShopOrderDetailReturn {
  const route = useRoute()
  const router = useRouter()
  const order = ref<OrderDetailRead | null>(null)
  const isLoading = ref(false)
  const isCancelling = ref(false)
  const isStartingPayment = ref(false)
  const isConfirming = ref(false)
  const paymentForm = ref<PaymentStartRead | null>(null)
  const isNotFound = ref(false)
  const loadError = ref(false)
  const notice = ref('')
  const isPaymentSucceeded = ref(false)
  let version = 0
  let active = true
  let pollTimer: ReturnType<typeof setTimeout> | null = null
  const isCurrent = (request: number): boolean => active && request === version
  const stopConfirming = (): void => {
    if (pollTimer !== null) clearTimeout(pollTimer)
    pollTimer = null
    isConfirming.value = false
  }
  const reset = (): number => {
    stopConfirming()
    paymentForm.value = null
    isStartingPayment.value = false
    isCancelling.value = false
    notice.value = ''
    isPaymentSucceeded.value = false
    order.value = null
    isNotFound.value = false
    loadError.value = false
    isLoading.value = true
    return ++version
  }
  const loadOrder = async (request: number): Promise<void> => {
    const number = route.params.orderNumber
    if (typeof number !== 'string' || !number) {
      isNotFound.value = true
      isLoading.value = false
      return
    }
    try {
      const data = unwrapShopResponse(await shopOrderAPI.get(number))
      if (isCurrent(request)) order.value = data
    } catch (error: unknown) {
      if (!isCurrent(request)) return
      if (isShopNotFound(error)) isNotFound.value = true
      else {
        loadError.value = true
        notice.value = shopErrorMessage(error, '訂單載入失敗，請重試。')
        showComposableApiErrorToast(error, notice.value)
      }
    } finally {
      if (isCurrent(request)) isLoading.value = false
    }
  }
  const reload = async (): Promise<void> => {
    await loadOrder(reset())
  }
  const startPayment = async (): Promise<void> => {
    if (
      isStartingPayment.value ||
      isCancelling.value ||
      isConfirming.value ||
      order.value?.status !== 'pending_payment' ||
      !order.value.can_start_payment
    )
      return
    const request = version
    const number = order.value.order_number
    isStartingPayment.value = true
    paymentForm.value = null
    notice.value = ''
    try {
      const data = unwrapShopResponse(await shopOrderAPI.startPayment(number))
      if (isCurrent(request)) paymentForm.value = data
    } catch (error: unknown) {
      if (!isCurrent(request)) return
      if (
        error instanceof AppError &&
        [
          'SHOP_ORDER_STATE_CONFLICT',
          'SHOP_PAYMENT_WINDOW_CLOSED',
          'SHOP_PAYMENT_ATTEMPTS_EXHAUSTED',
        ].includes(error.code)
      ) {
        const refreshedVersion = version + 1
        await reload()
        if (isCurrent(refreshedVersion))
          notice.value = shopErrorMessage(error, '訂單狀態已變更，請確認最新訂單。')
      } else if (isShopNotFound(error)) {
        order.value = null
        isNotFound.value = true
      } else {
        notice.value = shopErrorMessage(error, '發起付款失敗，請稍後再試。')
        showComposableApiErrorToast(error, notice.value)
      }
    } finally {
      if (isCurrent(request)) isStartingPayment.value = false
    }
  }
  const paymentFormError = (message: string): void => {
    paymentForm.value = null
    isStartingPayment.value = false
    notice.value = message
  }
  const confirmPayment = (request: number, number: string): void => {
    let attempts = 0
    isConfirming.value = true
    const poll = async (): Promise<void> => {
      pollTimer = null
      if (!isCurrent(request)) return
      ++attempts
      try {
        const data = unwrapShopResponse(await shopOrderAPI.get(number))
        if (!isCurrent(request)) return
        order.value = data
      } catch (error: unknown) {
        if (!isCurrent(request)) return
        console.warn('付款結果查詢失敗，將繼續確認', error)
      }
      if (!isCurrent(request)) return
      if (
        order.value?.status !== 'pending_payment' ||
        order.value.latest_payment_status === 'failed'
      ) {
        stopConfirming()
        if (order.value?.status === 'paid') isPaymentSucceeded.value = true
      } else if (attempts >= PAYMENT_POLL_MAX_ATTEMPTS) {
        stopConfirming()
        notice.value = '付款結果尚未確認，請稍後重新整理本頁'
      } else
        pollTimer = setTimeout((): void => {
          void poll()
        }, PAYMENT_POLL_INTERVAL_MS)
    }
    pollTimer = setTimeout((): void => {
      void poll()
    }, PAYMENT_POLL_INTERVAL_MS)
  }
  const openOrder = async (): Promise<void> => {
    const request = reset()
    const returned = route.query.payment === 'returned'
    const autoPay = route.query.pay === '1'
    if (returned || 'pay' in route.query) {
      const query = { ...route.query }
      if (returned) delete query.payment
      delete query.pay
      try {
        const failure = await router.replace({ path: route.path, query, hash: route.hash })
        if (failure) throw failure
      } catch (error: unknown) {
        if (!isCurrent(request)) return
        await loadOrder(request)
        if (isCurrent(request)) {
          notice.value = '付款導向資訊無法清除，請重新開啟訂單頁面。'
          showComposableApiErrorToast(error, notice.value)
        }
        return
      }
    }
    if (!isCurrent(request)) return
    await loadOrder(request)
    if (!isCurrent(request) || !order.value) return
    if (returned) {
      if (order.value.status === 'paid') isPaymentSucceeded.value = true
      else if (
        order.value.status === 'pending_payment' &&
        order.value.latest_payment_status !== 'failed'
      )
        confirmPayment(request, order.value.order_number)
    } else if (autoPay && order.value.can_start_payment) await startPayment()
  }
  const cancel = async (): Promise<void> => {
    if (
      isCancelling.value ||
      isStartingPayment.value ||
      isConfirming.value ||
      order.value?.status !== 'pending_payment'
    )
      return
    const number = order.value.order_number
    const request = version
    isCancelling.value = true
    try {
      await ElMessageBox.confirm('確定要取消此訂單嗎？', '取消訂單', {
        confirmButtonText: '取消訂單',
        cancelButtonText: '保留訂單',
        type: 'warning',
        distinguishCancelAndClose: true,
      })
    } catch (error: unknown) {
      if (!isCurrent(request)) return
      isCancelling.value = false
      if (error !== 'cancel' && error !== 'close')
        showUnexpectedErrorToast(error, '無法開啟取消確認')
      return
    }
    if (!isCurrent(request)) return
    notice.value = ''
    try {
      const data = unwrapShopResponse(await shopOrderAPI.cancel(number))
      if (active && request === version) order.value = data
    } catch (error: unknown) {
      if (!active || request !== version) return
      if (error instanceof AppError && error.code === 'SHOP_ORDER_STATE_CONFLICT') {
        const refreshedVersion = version + 1
        await reload()
        if (isCurrent(refreshedVersion))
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
      if (isCurrent(request)) isCancelling.value = false
    }
  }
  watch(
    (): string | string[] | undefined => route.params.orderNumber,
    (): void => {
      notice.value = ''
      void openOrder()
    },
  )
  onMounted((): void => {
    void openOrder()
  })
  onUnmounted((): void => {
    active = false
    ++version
    stopConfirming()
  })
  return {
    order,
    isLoading,
    isCancelling,
    isStartingPayment,
    isConfirming,
    paymentForm,
    isNotFound,
    loadError,
    notice,
    isPaymentSucceeded,
    reload,
    cancel,
    startPayment,
    paymentFormError,
  }
}
