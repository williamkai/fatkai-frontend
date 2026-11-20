/** 貨運方式與分類相同，為不分頁的靜態集合；寫入成功後整份重讀。 */
import type { Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminShopShippingMethodAPI } from '../api'
import type {
  AdminShippingMethod,
  AdminShippingMethodCreate,
  AdminShippingMethodUpdate,
} from '../types'

export interface UseAdminShopShippingMethodReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSubmitting: Ref<boolean>
  shippingMethods: Ref<AdminShippingMethod[]>
  fetchShippingMethods: () => Promise<void>
  createShippingMethod: (data: AdminShippingMethodCreate) => Promise<boolean>
  updateShippingMethod: (id: number, data: AdminShippingMethodUpdate) => Promise<boolean>
  deleteShippingMethod: (method: AdminShippingMethod) => Promise<boolean>
}

export function useAdminShopShippingMethod(): UseAdminShopShippingMethodReturn {
  const isLoading = ref(false)
  const loadError = ref(false)
  const isSubmitting = ref(false)
  const shippingMethods = ref<AdminShippingMethod[]>([])

  const fetchShippingMethods = async (): Promise<void> => {
    isLoading.value = true
    loadError.value = false
    try {
      const response = await adminShopShippingMethodAPI.list()
      if (response.result && response.data) shippingMethods.value = response.data
      else {
        loadError.value = true
        ElMessage.error(response.message || '貨運方式載入失敗')
      }
    } catch (error: unknown) {
      loadError.value = true
      showComposableApiErrorToast(error, '貨運方式載入失敗')
    } finally {
      isLoading.value = false
    }
  }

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
      await fetchShippingMethods()
      return true
    } catch (error: unknown) {
      // 沿用分類／商品：400、422 已由全域處理；404 等未處理錯誤補單一提示。
      showComposableApiErrorToast(error, failMessage)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const deleteShippingMethod = (method: AdminShippingMethod): Promise<boolean> =>
    confirmAndDelete(
      async () => {
        const response = await adminShopShippingMethodAPI.delete(method.id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除貨運方式失敗')
          return false
        }
      },
      {
        message: `確定要刪除「${method.name}」嗎？此操作為軟刪除，過往訂單不受影響；暫時不使用可改為停用。`,
        errorFallback: '刪除貨運方式失敗',
        afterSuccess: fetchShippingMethods,
      },
    )

  onMounted(() => {
    void fetchShippingMethods()
  })

  return {
    isLoading,
    loadError,
    isSubmitting,
    shippingMethods,
    fetchShippingMethods,
    createShippingMethod: (data) =>
      submit(() => adminShopShippingMethodAPI.create(data), '貨運方式已新增', '新增貨運方式失敗'),
    updateShippingMethod: (id, data) =>
      submit(
        () => adminShopShippingMethodAPI.update(id, data),
        '貨運方式已更新',
        '更新貨運方式失敗',
      ),
    deleteShippingMethod,
  }
}
