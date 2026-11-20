import type { Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { unwrapShopResponse } from '@/features/shop/utils/checkoutErrors'
import { adminShopOrderAPI } from '../api'
import type {
  AdminShopOrderDetail,
  AdminShopOrderListItem,
  AdminShopOrderQueryParams,
} from '../types'

export interface UseAdminShopOrdersReturn {
  orders: Ref<AdminShopOrderListItem[]>
  total: Ref<number>
  queryParams: AdminShopOrderQueryParams
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  orderNumberSearch: Ref<string>
  updateOrderNumberSearch: (value: string) => void
  handleSearch: () => void
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  detail: Ref<AdminShopOrderDetail | null>
  isDetailVisible: Ref<boolean>
  isLoadingDetail: Ref<boolean>
  detailLoadError: Ref<boolean>
  notice: Ref<string>
  isSubmitting: Ref<boolean>
  isShipFormVisible: Ref<boolean>
  openDetail: (order: AdminShopOrderListItem) => Promise<void>
  closeDetail: () => void
  reloadDetail: () => Promise<void>
  openShipForm: () => void
  shipOrder: (trackingNumber: string) => Promise<boolean>
  completeOrder: () => Promise<boolean>
}

export function useAdminShopOrders(): UseAdminShopOrdersReturn {
  const {
    list: orders,
    total,
    queryParams,
    isLoading,
    loadError,
    fetchData,
    handleSearch: search,
    changePage,
  } = useBaseList<AdminShopOrderListItem, AdminShopOrderQueryParams>(adminShopOrderAPI, {
    page: 1,
    per_page: 20,
    status: undefined,
    fulfilment_status: undefined,
    order_number: undefined,
  })
  const orderNumberSearch = ref('')
  const detail = ref<AdminShopOrderDetail | null>(null)
  const isDetailVisible = ref(false)
  const isLoadingDetail = ref(false)
  const detailLoadError = ref(false)
  const notice = ref('')
  const isSubmitting = ref(false)
  const isShipFormVisible = ref(false)
  let selectedNumber: string | null = null
  let generation = 0
  let active = true

  const updateOrderNumberSearch = (value: string): void => {
    orderNumberSearch.value = value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 32)
  }
  const handleSearch = (): void => {
    queryParams.order_number = orderNumberSearch.value || undefined
    search()
  }

  const reportError = (error: unknown, message: string): void => {
    showComposableApiErrorToast(error, message)
    if (!(error instanceof AppError)) {
      console.error(message, error)
      ElMessage.error(message)
    }
  }

  const reloadDetail = async (): Promise<void> => {
    if (!selectedNumber || !active) return
    const number = selectedNumber
    const request = ++generation
    detail.value = null
    detailLoadError.value = false
    isLoadingDetail.value = true
    try {
      const data = unwrapShopResponse(await adminShopOrderAPI.get(number))
      if (active && request === generation) detail.value = data
    } catch (error: unknown) {
      if (!active || request !== generation) return
      detailLoadError.value = true
      reportError(error, '訂單明細載入失敗')
    } finally {
      if (active && request === generation) isLoadingDetail.value = false
    }
  }

  const openDetail = async (order: AdminShopOrderListItem): Promise<void> => {
    if (isSubmitting.value) return
    selectedNumber = order.order_number
    isDetailVisible.value = true
    isShipFormVisible.value = false
    notice.value = ''
    await reloadDetail()
  }
  const closeDetail = (): void => {
    if (isSubmitting.value) return
    ++generation
    selectedNumber = null
    detail.value = null
    isDetailVisible.value = false
    isShipFormVisible.value = false
    isLoadingDetail.value = false
    detailLoadError.value = false
    notice.value = ''
  }
  const canShip = (): boolean =>
    detail.value?.status === 'paid' && detail.value.fulfilment_status === 'unfulfilled'
  const openShipForm = (): void => {
    if (!isSubmitting.value && canShip()) isShipFormVisible.value = true
  }

  /** 呼叫端持有提交鎖（包含完成訂單的確認階段），避免重複操作。 */
  const runAction = async (
    action: () => ReturnType<typeof adminShopOrderAPI.complete>,
    successMessage: string,
  ): Promise<boolean> => {
    const request = generation
    notice.value = ''
    try {
      const data = unwrapShopResponse(await action())
      if (!active) return true
      if (request === generation) {
        detail.value = data
        isShipFormVisible.value = false
      }
      ElMessage.success(successMessage)
      await fetchData()
      return true
    } catch (error: unknown) {
      if (!active) return false
      if (error instanceof AppError && error.code === 'SHOP_ORDER_STATE_CONFLICT') {
        isShipFormVisible.value = false
        notice.value = '訂單狀態已變更，請確認重新載入的最新資料。'
        await Promise.all([reloadDetail(), fetchData()])
      } else {
        notice.value = '訂單操作失敗，請稍後再試。'
        reportError(error, notice.value)
      }
      return false
    } finally {
      if (active) isSubmitting.value = false
    }
  }

  const shipOrder = async (trackingNumber: string): Promise<boolean> => {
    if (!active || isSubmitting.value || !canShip() || !detail.value) return false
    const tracking = trackingNumber.trim()
    if (tracking.length < 1 || tracking.length > 100) {
      ElMessage.warning('請輸入 1–100 字元的物流追蹤號碼')
      return false
    }
    const number = detail.value.order_number
    isSubmitting.value = true
    return runAction(
      () => adminShopOrderAPI.ship(number, { tracking_number: tracking }),
      '訂單已出貨',
    )
  }

  const completeOrder = async (): Promise<boolean> => {
    if (!active || isSubmitting.value || detail.value?.fulfilment_status !== 'shipped') return false
    const number = detail.value.order_number
    isSubmitting.value = true
    try {
      await ElMessageBox.confirm(`確定要將訂單 ${number} 標記為已完成嗎？`, '完成訂單', {
        confirmButtonText: '完成訂單',
        cancelButtonText: '取消',
        type: 'warning',
        distinguishCancelAndClose: true,
      })
    } catch (error: unknown) {
      isSubmitting.value = false
      if (error !== 'cancel' && error !== 'close') reportError(error, '無法開啟完成訂單確認')
      return false
    }
    if (!active || detail.value?.order_number !== number) {
      isSubmitting.value = false
      return false
    }
    return runAction(() => adminShopOrderAPI.complete(number), '訂單已完成')
  }

  onMounted((): void => {
    void fetchData()
  })
  onUnmounted((): void => {
    active = false
    ++generation
  })

  return {
    orders,
    total,
    queryParams,
    isLoading,
    loadError,
    orderNumberSearch,
    updateOrderNumberSearch,
    handleSearch,
    fetchData,
    changePage,
    detail,
    isDetailVisible,
    isLoadingDetail,
    detailLoadError,
    notice,
    isSubmitting,
    isShipFormVisible,
    openDetail,
    closeDetail,
    reloadDetail,
    openShipForm,
    shipOrder,
    completeOrder,
  }
}
