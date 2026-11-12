import type { ComputedRef, Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { shopProductAPI } from '../api'
import type { ProductPublicRead, ProductVariantRead } from '../types'

export interface UseShopProductDetailReturn {
  product: Ref<ProductPublicRead | null>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isNotFound: Ref<boolean>
  selectedVariantId: Ref<number | null>
  selectedVariant: ComputedRef<ProductVariantRead | null>
  quantity: Ref<number>
  fetchProduct: () => Promise<void>
}

export function useShopProductDetail(): UseShopProductDetailReturn {
  const route = useRoute()
  const product = ref<ProductPublicRead | null>(null)
  const isLoading = ref(false)
  const loadError = ref(false)
  const isNotFound = ref(false)
  const selectedVariantId = ref<number | null>(null)
  const quantity = ref(1)
  const selectedVariant = computed<ProductVariantRead | null>(
    () =>
      product.value?.variants.find(
        (variant: ProductVariantRead): boolean => variant.id === selectedVariantId.value,
      ) ?? null,
  )
  let productRequest = 0

  const fetchProduct = async (): Promise<void> => {
    const request = ++productRequest
    product.value = null
    selectedVariantId.value = null
    quantity.value = 1
    loadError.value = false
    isNotFound.value = false
    const rawId = route.params.id
    const id = typeof rawId === 'string' && /^\d+$/.test(rawId) ? Number(rawId) : NaN
    if (!Number.isSafeInteger(id) || id < 1) {
      isNotFound.value = true
      isLoading.value = false
      return
    }
    isLoading.value = true
    try {
      const response = await shopProductAPI.getById(id)
      if (request !== productRequest) return
      if (response.result && response.data) {
        product.value = response.data
        selectedVariantId.value = response.data.variants[0]?.id ?? null
      } else if (response.code === 'RES_NOT_FOUND') {
        isNotFound.value = true
      } else {
        loadError.value = true
        ElMessage.error(response.message || '商品載入失敗')
      }
    } catch (error: unknown) {
      if (request !== productRequest) return
      if (error instanceof AppError && (error.status === 404 || error.code === 'RES_NOT_FOUND')) {
        isNotFound.value = true
      } else {
        loadError.value = true
        showComposableApiErrorToast(error, '商品載入失敗')
      }
    } finally {
      if (request === productRequest) isLoading.value = false
    }
  }

  watch(
    () => route.params.id,
    (): void => {
      void fetchProduct()
    },
  )
  onMounted((): void => {
    void fetchProduct()
  })
  onUnmounted((): void => {
    productRequest += 1
  })

  return {
    product,
    isLoading,
    loadError,
    isNotFound,
    selectedVariantId,
    selectedVariant,
    quantity,
    fetchProduct,
  }
}
