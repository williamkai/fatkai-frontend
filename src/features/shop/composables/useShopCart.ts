import type { ComputedRef, Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast, showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { shopProductAPI } from '../api'
import { useShopCartStore } from '../stores/shopCart'
import type { ProductVariantCartRead, ShopCartItem, ShopCartRow } from '../types'

export interface UseShopCartReturn {
  rows: ComputedRef<ShopCartRow[]>
  subtotal: ComputedRef<number>
  totalQuantity: ComputedRef<number>
  addRevision: ComputedRef<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  drawerVisible: Ref<boolean>
  refresh: () => Promise<void>
  setQuantity: (variantId: number, quantity: number | undefined) => void
  remove: (variantId: number) => void
  clearCart: () => Promise<void>
}

export function useShopCart(page: boolean = false): UseShopCartReturn {
  const cart = useShopCartStore()
  const drawerVisible = ref(false)
  const isLoading = ref(false)
  const loadError = ref(false)
  const variants = ref(new Map<number, ProductVariantCartRead>())
  const checkedIds = ref(new Set<number>())
  let requestVersion = 0

  const rows = computed<ShopCartRow[]>(() =>
    cart.items.map((item: ShopCartItem): ShopCartRow => {
      const variant = variants.value.get(item.variantId) ?? null
      const pending = isLoading.value || loadError.value || !checkedIds.value.has(item.variantId)
      return {
        ...item,
        variant,
        status: pending ? 'pending' : variant?.is_purchasable ? 'available' : 'unavailable',
      }
    }),
  )
  const subtotal = computed<number>(() =>
    rows.value.reduce(
      (total: number, row: ShopCartRow): number =>
        total + (row.status === 'available' && row.variant ? row.variant.price * row.quantity : 0),
      0,
    ),
  )

  const refresh = async (): Promise<void> => {
    const version = ++requestVersion
    const ids = cart.items.map((item: ShopCartItem): number => item.variantId)
    loadError.value = false
    if (ids.length === 0) {
      variants.value = new Map()
      checkedIds.value = new Set()
      isLoading.value = false
      return
    }
    isLoading.value = true
    try {
      // 後端每次最多 100 個 ID；購物車本身不限制不同規格數。
      const batches: number[][] = []
      for (let start = 0; start < ids.length; start += 100)
        batches.push(ids.slice(start, start + 100))
      const responses = await Promise.all(
        batches.map((batch: number[]) => shopProductAPI.getVariants(batch)),
      )
      if (version !== requestVersion) return
      const next = new Map<number, ProductVariantCartRead>()
      for (const response of responses) {
        if (!response.result)
          throw new AppError({
            message: response.message || '購物車更新失敗',
            code: 'UNKNOWN',
            status: 200,
            handled: false,
          })
        for (const variant of response.data) next.set(variant.id, variant)
      }
      variants.value = next
      checkedIds.value = new Set(ids)
    } catch (error: unknown) {
      if (version !== requestVersion) return
      loadError.value = true
      showComposableApiErrorToast(error, '購物車更新失敗')
    } finally {
      if (version === requestVersion) isLoading.value = false
    }
  }

  watch(
    () => cart.items.map((item: ShopCartItem): number => item.variantId),
    (ids: number[], previous: number[]): void => {
      if (ids.length === 0 || ids.some((id: number): boolean => !previous.includes(id)))
        void refresh()
    },
  )
  watch(drawerVisible, (visible: boolean): void => {
    if (visible) void refresh()
  })
  onMounted((): void => {
    if (page) void refresh()
  })
  onUnmounted((): void => {
    requestVersion += 1
  })

  const clearCart = async (): Promise<void> => {
    if (!cart.items.length) return
    try {
      await ElMessageBox.confirm('確定要清空購物車嗎？', '清空購物車', {
        confirmButtonText: '清空',
        cancelButtonText: '取消',
        type: 'warning',
        distinguishCancelAndClose: true,
      })
      cart.clear()
    } catch (error: unknown) {
      if (error === 'cancel' || error === 'close') return
      showUnexpectedErrorToast(error, '無法清空購物車')
    }
  }

  return {
    rows,
    subtotal,
    totalQuantity: computed<number>(() => cart.totalQuantity),
    addRevision: computed<number>(() => cart.addRevision),
    isLoading,
    loadError,
    drawerVisible,
    refresh,
    setQuantity: cart.setQuantity,
    remove: cart.remove,
    clearCart,
  }
}
