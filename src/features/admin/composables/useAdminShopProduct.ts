import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminShopProductAPI } from '../api'
import type {
  AdminProduct,
  AdminProductCreate,
  AdminProductQueryParams,
  AdminProductUpdate,
} from '../types'

export interface UseAdminShopProductReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSubmitting: Ref<boolean>
  products: Ref<AdminProduct[]>
  total: Ref<number>
  queryParams: AdminProductQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createProduct: (data: AdminProductCreate) => Promise<boolean>
  updateProduct: (id: number, data: AdminProductUpdate) => Promise<boolean>
  deleteProduct: (product: AdminProduct) => Promise<boolean>
  /** 表單有未儲存變更時，關閉前向使用者確認 */
  confirmDiscardChanges: () => Promise<boolean>
}

export function useAdminShopProduct(): UseAdminShopProductReturn {
  const {
    list: products,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
    isLoading,
    loadError,
  } = useBaseList<AdminProduct, AdminProductQueryParams>(adminShopProductAPI, {
    page: 1,
    per_page: 10,
    category_id: null,
    is_listed: null,
  })
  const isSubmitting = ref(false)

  /** 寫入共用流程：成功 toast → 重讀清單；失敗交給全域／備援訊息，不重複跳 toast */
  const submit = async (
    run: () => Promise<{ result: boolean; message?: string }>,
    successMessage: string,
    failMessage: string,
  ): Promise<boolean> => {
    if (isSubmitting.value) return false
    isSubmitting.value = true
    try {
      const response = await run()
      if (!response.result) {
        ElMessage.error(response.message || failMessage)
        return false
      }
      ElMessage.success(successMessage)
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, failMessage)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const confirmDiscardChanges = async (): Promise<boolean> => {
    try {
      await ElMessageBox.confirm('有尚未儲存的變更，確定要關閉嗎？', '放棄變更', {
        confirmButtonText: '放棄變更',
        cancelButtonText: '繼續編輯',
        type: 'warning',
      })
      return true
    } catch {
      return false
    }
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    isLoading,
    loadError,
    isSubmitting,
    products,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    createProduct: (data) =>
      submit(() => adminShopProductAPI.create(data), '商品已新增', '新增商品失敗'),
    updateProduct: (id, data) =>
      submit(() => adminShopProductAPI.update(id, data), '商品已更新', '更新商品失敗'),
    deleteProduct: (product) =>
      handleDelete(
        product.id,
        `確定要刪除「${product.name}」嗎？刪除後無法復原；暫時不販售請改用下架。`,
      ),
    confirmDiscardChanges,
  }
}
