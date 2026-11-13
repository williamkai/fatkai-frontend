import type { ComputedRef, Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { shopCheckoutAPI, shopOrderAPI, shopShippingMethodAPI } from '../api'
import { useShopCartStore } from '../stores/shopCart'
import type {
  CheckoutItem,
  CheckoutPreviewRead,
  ShippingMethodPublicRead,
  ShopCartItem,
  UnpurchasableVariant,
} from '../types'
import {
  isShopNotFound,
  readCheckoutAmounts,
  readUnpurchasableVariants,
  shopErrorMessage,
  unwrapShopResponse,
} from '../utils/checkoutErrors'
import { useShopCheckoutDraft } from './useShopCheckoutDraft'
import { useShopShippingAddress, type UseShopShippingAddressReturn } from './useShopShippingAddress'
import { useShopStoreMap, type UseShopStoreMapReturn } from './useShopStoreMap'

export interface UseShopCheckoutReturn {
  methods: Ref<ShippingMethodPublicRead[]>
  selectedMethodId: Ref<number | null>
  selectedMethod: ComputedRef<ShippingMethodPublicRead | null>
  buyerNote: Ref<string>
  preview: Ref<CheckoutPreviewRead | null>
  unavailableVariants: Ref<UnpurchasableVariant[]>
  notice: Ref<string>
  methodsError: Ref<boolean>
  previewError: Ref<boolean>
  isLoadingMethods: Ref<boolean>
  isLoadingPreview: Ref<boolean>
  isSubmitting: Ref<boolean>
  isEmpty: ComputedRef<boolean>
  canSubmit: ComputedRef<boolean>
  addresses: UseShopShippingAddressReturn
  storeMap: UseShopStoreMapReturn
  reloadMethods: () => Promise<void>
  refreshPreview: () => Promise<void>
  openStoreMap: () => Promise<void>
  submit: () => Promise<void>
}

export function useShopCheckout(): UseShopCheckoutReturn {
  const router = useRouter()
  const route = useRoute()
  const cart = useShopCartStore()
  const draftStorage = useShopCheckoutDraft()
  const methods = ref<ShippingMethodPublicRead[]>([])
  const selectedMethodId = ref<number | null>(null)
  const selectedMethod = computed<ShippingMethodPublicRead | null>(
    () =>
      methods.value.find(
        (method: ShippingMethodPublicRead): boolean => method.id === selectedMethodId.value,
      ) ?? null,
  )
  const buyerNote = ref('')
  const preview = ref<CheckoutPreviewRead | null>(null)
  const unavailableVariants = ref<UnpurchasableVariant[]>([])
  const notice = ref('')
  const methodsError = ref(false)
  const previewError = ref(false)
  const isLoadingMethods = ref(false)
  const isLoadingPreview = ref(false)
  const isSubmitting = ref(false)
  const completed = ref(false)
  const addresses = useShopShippingAddress(selectedMethod, async (): Promise<void> => {
    await resetShipping()
  })
  const storeMap = useShopStoreMap()
  const items = computed<CheckoutItem[]>(() =>
    cart.items.map(
      (item: ShopCartItem): CheckoutItem => ({
        variant_id: item.variantId,
        quantity: item.quantity,
      }),
    ),
  )
  const isEmpty = computed<boolean>(() => !cart.items.length && !completed.value)
  const canSubmit = computed<boolean>(
    () =>
      !isEmpty.value &&
      !completed.value &&
      !!selectedMethod.value &&
      !!addresses.selectedAddress.value &&
      preview.value?.total != null &&
      !isLoadingMethods.value &&
      !isLoadingPreview.value &&
      !isSubmitting.value &&
      !addresses.isLoading.value &&
      !addresses.isSaving.value &&
      !storeMap.isLoading.value &&
      !unavailableVariants.value.length &&
      buyerNote.value.length <= 1000,
  )
  let active = true
  let initialized = false
  let previewVersion = 0
  let methodsVersion = 0

  const reloadMethods = async (): Promise<void> => {
    const version = ++methodsVersion
    isLoadingMethods.value = true
    methodsError.value = false
    try {
      const result = unwrapShopResponse(await shopShippingMethodAPI.list())
      if (!active || version !== methodsVersion) return
      methods.value = result
      if (
        !result.some(
          (method: ShippingMethodPublicRead): boolean => method.id === selectedMethodId.value,
        )
      )
        selectedMethodId.value = result.length === 1 ? result[0]!.id : null
    } catch (error: unknown) {
      if (!active || version !== methodsVersion) return
      methods.value = []
      selectedMethodId.value = null
      methodsError.value = true
      notice.value = shopErrorMessage(error, '貨運方式載入失敗，請重試。')
      showComposableApiErrorToast(error, notice.value)
    } finally {
      if (active && version === methodsVersion) isLoadingMethods.value = false
    }
  }
  const resetShipping = async (): Promise<void> => {
    // 暫停 watcher，確保失效後仍須由顧客重新選擇。
    const wasInitialized = initialized
    initialized = false
    ++previewVersion
    preview.value = null
    isLoadingPreview.value = false
    await Promise.all([reloadMethods(), addresses.reload(false)])
    if (!active) return
    selectedMethodId.value = null
    await addresses.reload(false)
    initialized = wasInitialized
    notice.value = '貨運方式或收件資料已變更，請重新選擇後確認金額。'
  }
  const handleCheckoutError = async (error: unknown): Promise<void> => {
    if (error instanceof AppError && error.code === 'SHOP_VARIANTS_UNPURCHASABLE') {
      unavailableVariants.value = readUnpurchasableVariants(error.data)
      preview.value = null
      notice.value = '部分商品已無法購買，請返回購物車調整。'
    } else if (error instanceof AppError && error.code === 'SHOP_TOTAL_MISMATCH') {
      const amounts = readCheckoutAmounts(error.data)
      preview.value = amounts && preview.value ? { ...preview.value, ...amounts } : null
      notice.value = '訂單金額已變更，請確認最新金額後再次送出訂單。'
    } else if (
      isShopNotFound(error) ||
      (error instanceof AppError && error.code === 'SHOP_SHIPPING_MISMATCH')
    ) {
      await resetShipping()
    } else {
      notice.value = shopErrorMessage(error, '結帳暫時無法完成，請稍後重試。')
      showComposableApiErrorToast(error, notice.value)
    }
  }
  const refreshPreview = async (): Promise<void> => {
    const version = ++previewVersion
    preview.value = null
    previewError.value = false
    unavailableVariants.value = []
    isLoadingPreview.value = false
    if (!items.value.length || completed.value) return
    if (items.value.length > 50) {
      previewError.value = true
      notice.value = '每筆訂單最多 50 種規格，請返回購物車調整。'
      return
    }
    isLoadingPreview.value = true
    try {
      const result = unwrapShopResponse(
        await shopCheckoutAPI.preview({
          items: items.value,
          shipping_method_id: selectedMethod.value?.id ?? null,
        }),
      )
      if (!active || version !== previewVersion) return
      preview.value = result
    } catch (error: unknown) {
      if (!active || version !== previewVersion) return
      previewError.value = true
      await handleCheckoutError(error)
    } finally {
      if (active && version === previewVersion) isLoadingPreview.value = false
    }
  }
  const openStoreMap = async (): Promise<void> => {
    const method = selectedMethod.value
    if (!method?.store_brand) return
    await storeMap.openMap(method.store_brand, {
      shippingMethodId: method.id,
      buyerNote: buyerNote.value,
    })
  }
  const submit = async (): Promise<void> => {
    if (
      !canSubmit.value ||
      !selectedMethod.value ||
      !addresses.selectedAddress.value ||
      preview.value?.total == null
    )
      return
    isSubmitting.value = true
    notice.value = ''
    try {
      const order = unwrapShopResponse(
        await shopOrderAPI.create({
          items: items.value,
          shipping_method_id: selectedMethod.value.id,
          shipping_address_id: addresses.selectedAddress.value.id,
          expected_total: preview.value.total,
          buyer_note: buyerNote.value || null,
        }),
      )
      completed.value = true
      cart.clear()
      draftStorage.clear()
      if (!active) return
      await router.replace({
        name: 'ShopOrderDetail',
        params: { orderNumber: order.order_number },
        query: { pay: '1' },
      })
    } catch (error: unknown) {
      if (!active) return
      if (completed.value) {
        notice.value = '訂單已建立，頁面暫時無法切換，請重新載入訂單頁面。'
        console.error(notice.value, error)
      } else await handleCheckoutError(error)
    } finally {
      if (active) isSubmitting.value = false
    }
  }
  watch(
    [items, selectedMethod],
    (): void => {
      ++previewVersion
      preview.value = null
      isLoadingPreview.value = false
      if (initialized && !isSubmitting.value) {
        notice.value = ''
        void refreshPreview()
      }
    },
    { flush: 'sync' },
  )
  onMounted(async (): Promise<void> => {
    const returning =
      route.query.store_map_token !== undefined || route.query.store_map_error !== undefined
    if (returning) {
      const draft = draftStorage.restore()
      if (draft) {
        selectedMethodId.value = draft.shippingMethodId
        buyerNote.value = draft.buyerNote
      }
    }
    const [store] = await Promise.all([storeMap.consumeReturn(), reloadMethods()])
    if (!active) return
    if (store) {
      const method =
        methods.value.find(
          (item: ShippingMethodPublicRead): boolean =>
            item.kind === 'store_pickup' &&
            item.store_brand === store.store_brand &&
            item.id === selectedMethodId.value,
        ) ??
        methods.value.find(
          (item: ShippingMethodPublicRead): boolean =>
            item.kind === 'store_pickup' && item.store_brand === store.store_brand,
        )
      if (method) {
        selectedMethodId.value = method.id
        addresses.openStore(store)
      } else notice.value = '此門市的貨運方式已停用，請重新選擇貨運方式。'
    }
    initialized = true
    void refreshPreview()
  })
  onUnmounted((): void => {
    active = false
    ++previewVersion
    ++methodsVersion
  })
  return {
    methods,
    selectedMethodId,
    selectedMethod,
    buyerNote,
    preview,
    unavailableVariants,
    notice,
    methodsError,
    previewError,
    isLoadingMethods,
    isLoadingPreview,
    isSubmitting,
    isEmpty,
    canSubmit,
    addresses,
    storeMap,
    reloadMethods,
    refreshPreview,
    openStoreMap,
    submit,
  }
}
