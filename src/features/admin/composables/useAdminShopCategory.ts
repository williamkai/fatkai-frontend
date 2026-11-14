/**
 * Admin 商品分類管理：受限靜態集合（不分頁、含已停用），
 * 所以不用 useBaseList，直接整份讀取、改完重讀。
 */
import type { Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminShopCategoryAPI } from '../api'
import type {
  AdminProductCategory,
  AdminProductCategoryCreate,
  AdminProductCategoryUpdate,
} from '../types'

export interface UseAdminShopCategoryReturn {
  isLoading: Ref<boolean>
  isSubmitting: Ref<boolean>
  categories: Ref<AdminProductCategory[]>
  fetchCategories: () => Promise<void>
  createCategory: (data: AdminProductCategoryCreate) => Promise<boolean>
  updateCategory: (id: number, data: AdminProductCategoryUpdate) => Promise<boolean>
  deleteCategory: (category: AdminProductCategory) => Promise<boolean>
}

export function useAdminShopCategory(): UseAdminShopCategoryReturn {
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const categories = ref<AdminProductCategory[]>([])

  const fetchCategories = async (): Promise<void> => {
    isLoading.value = true
    try {
      const response = await adminShopCategoryAPI.list()
      if (response.result && response.data) categories.value = response.data
      else ElMessage.error(response.message || '商品分類載入失敗')
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '商品分類載入失敗')
    } finally {
      isLoading.value = false
    }
  }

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
      await fetchCategories()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, failMessage)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const deleteCategory = (category: AdminProductCategory): Promise<boolean> =>
    confirmAndDelete(
      async () => {
        const response = await adminShopCategoryAPI.delete(category.id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
      },
      {
        message: `確定要刪除「${category.name}」嗎？若仍有商品使用會被拒絕，請改為停用。`,
        errorFallback: '刪除失敗，仍有商品使用時請改為停用',
        afterSuccess: fetchCategories,
      },
    )

  onMounted(() => {
    void fetchCategories()
  })

  return {
    isLoading,
    isSubmitting,
    categories,
    fetchCategories,
    createCategory: (data) =>
      submit(() => adminShopCategoryAPI.create(data), '分類已新增', '新增分類失敗'),
    updateCategory: (id, data) =>
      submit(() => adminShopCategoryAPI.update(id, data), '分類已更新', '更新分類失敗'),
    deleteCategory,
  }
}
