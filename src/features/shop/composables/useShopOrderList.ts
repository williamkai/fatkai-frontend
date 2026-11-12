import type { Ref } from 'vue'
import { useBaseList } from '@/composables/useBaseList'
import { shopOrderAPI } from '../api/checkout'
import type { OrderListQuery, OrderListRead, OrderStatus } from '../types/checkout'

export interface UseShopOrderListReturn {
  orders: Ref<OrderListRead[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  queryParams: OrderListQuery
  fetchOrders: () => Promise<void>
  changePage: (page: number) => void
  setStatus: (status: OrderStatus | undefined) => void
}

export function useShopOrderList(): UseShopOrderListReturn {
  const {
    list: orders,
    total,
    isLoading,
    loadError,
    queryParams,
    fetchData: fetchOrders,
    changePage,
    handleSearch,
  } = useBaseList<OrderListRead, OrderListQuery>(shopOrderAPI, {
    page: 1,
    per_page: 20,
  })

  const setStatus = (status: OrderStatus | undefined): void => {
    if (status === queryParams.status) return
    queryParams.status = status
    handleSearch()
  }

  onMounted((): void => {
    void fetchOrders()
  })

  return { orders, total, isLoading, loadError, queryParams, fetchOrders, changePage, setStatus }
}
