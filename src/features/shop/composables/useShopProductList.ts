import type { Ref } from 'vue'
import type { LocationQueryValue } from 'vue-router'

import { useBaseList } from '@/composables/useBaseList'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { shopCategoryAPI, shopProductAPI } from '../api'
import type {
  ProductCategoryRead,
  ProductPublicListRead,
  ProductPublicSearchParams,
  ShopViewMode,
} from '../types'

export interface UseShopProductListReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  products: Ref<ProductPublicListRead[]>
  total: Ref<number>
  queryParams: ProductPublicSearchParams
  fetchProducts: () => Promise<void>
  changePage: (page: number) => void
  categories: Ref<ProductCategoryRead[]>
  isCategoryLoading: Ref<boolean>
  categoryLoadError: Ref<boolean>
  fetchCategories: () => Promise<void>
  handleCategoryFilter: (value: string) => Promise<void>
  viewMode: Ref<ShopViewMode>
  setViewMode: (mode: ShopViewMode) => void
}

export const SHOP_VIEW_STORAGE_KEY = 'shop-catalog-view:v1'

function readViewMode(): ShopViewMode {
  try {
    return localStorage.getItem(SHOP_VIEW_STORAGE_KEY) === 'list' ? 'list' : 'card'
  } catch (error: unknown) {
    console.warn('無法讀取商品檢視偏好，使用卡片檢視', error)
    return 'card'
  }
}

function parseCategoryId(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

export function useShopProductList(): UseShopProductListReturn {
  const viewMode = ref<ShopViewMode>(readViewMode())
  const setViewMode = (mode: ShopViewMode): void => {
    viewMode.value = mode
    try {
      localStorage.setItem(SHOP_VIEW_STORAGE_KEY, mode)
    } catch (error: unknown) {
      console.warn('無法儲存商品檢視偏好，本次瀏覽仍可切換', error)
    }
  }
  const route = useRoute()
  const router = useRouter()
  const {
    list: products,
    total,
    queryParams,
    fetchData: fetchProducts,
    handleSearch,
    changePage,
    isLoading,
    loadError,
  } = useBaseList<ProductPublicListRead, ProductPublicSearchParams>(shopProductAPI, {
    page: 1,
    per_page: 12,
    category_id: parseCategoryId(route.query.category_id),
  })
  const categories = ref<ProductCategoryRead[]>([])
  const isCategoryLoading = ref(false)
  const categoryLoadError = ref(false)
  let categoryRequest = 0

  const fetchCategories = async (): Promise<void> => {
    const request = ++categoryRequest
    isCategoryLoading.value = true
    try {
      const response = await shopCategoryAPI.list()
      if (request !== categoryRequest) return
      categoryLoadError.value = !response.result
      if (response.result) categories.value = response.data
      else ElMessage.error(response.message || '商品分類載入失敗')
    } catch (error: unknown) {
      if (request !== categoryRequest) return
      categoryLoadError.value = true
      showComposableApiErrorToast(error, '商品分類載入失敗', { silentCodes: ['RES_NOT_FOUND'] })
    } finally {
      if (request === categoryRequest) isCategoryLoading.value = false
    }
  }

  // 以網址為篩選來源，讓分享連結與瀏覽器上一頁／下一頁套用相同條件。
  watch(
    () => parseCategoryId(route.query.category_id),
    (categoryId: number | undefined): void => {
      if (categoryId === queryParams.category_id) return
      queryParams.category_id = categoryId
      handleSearch()
    },
  )

  const handleCategoryFilter = async (value: string): Promise<void> => {
    const categoryId = parseCategoryId(value)
    if (categoryId === queryParams.category_id) return
    await router.replace({
      query: { ...route.query, category_id: categoryId?.toString() },
    })
  }

  onMounted((): void => {
    void fetchCategories()
    void fetchProducts()
  })
  onUnmounted((): void => {
    categoryRequest += 1
  })

  return {
    isLoading,
    loadError,
    products,
    total,
    queryParams,
    fetchProducts,
    changePage,
    categories,
    isCategoryLoading,
    categoryLoadError,
    fetchCategories,
    handleCategoryFilter,
    viewMode,
    setViewMode,
  }
}
