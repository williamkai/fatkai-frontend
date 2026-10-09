/**
 * Admin 食物廠商／分類管理：兩份清單都是受限靜態集合（不分頁、含已停用），
 * 所以不用 useBaseList，直接整份讀取、改完重讀。
 */
import type { Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { FoodOptionItem } from '@/features/food-library/types'

import { adminFoodCategoryAPI, adminFoodOptionsAPI, adminFoodVendorAPI } from '../api'
import type {
  AdminFoodCategory,
  AdminFoodCategoryCreate,
  AdminFoodCategoryUpdate,
  AdminFoodVendor,
  AdminFoodVendorCreate,
  AdminFoodVendorUpdate,
} from '../types'

export interface UseAdminFoodCatalogReturn {
  isLoading: Ref<boolean>
  isSubmitting: Ref<boolean>
  vendors: Ref<AdminFoodVendor[]>
  categories: Ref<AdminFoodCategory[]>
  /** 通路類型選項（中文標籤取自 /v1/options/，不寫死） */
  channelOptions: Ref<FoodOptionItem[]>
  fetchAll: () => Promise<void>
  createVendor: (data: AdminFoodVendorCreate) => Promise<boolean>
  updateVendor: (id: number, data: AdminFoodVendorUpdate) => Promise<boolean>
  deleteVendor: (vendor: AdminFoodVendor) => Promise<boolean>
  createCategory: (data: AdminFoodCategoryCreate) => Promise<boolean>
  updateCategory: (id: number, data: AdminFoodCategoryUpdate) => Promise<boolean>
  deleteCategory: (category: AdminFoodCategory) => Promise<boolean>
}

export function useAdminFoodCatalog(): UseAdminFoodCatalogReturn {
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const vendors = ref<AdminFoodVendor[]>([])
  const categories = ref<AdminFoodCategory[]>([])
  const channelOptions = ref<FoodOptionItem[]>([])

  const fetchAll = async (): Promise<void> => {
    isLoading.value = true
    try {
      const [vendorRes, categoryRes, optionsRes] = await Promise.all([
        adminFoodVendorAPI.list(),
        adminFoodCategoryAPI.list(),
        adminFoodOptionsAPI.getNutrition(),
      ])
      if (vendorRes.result && vendorRes.data) vendors.value = vendorRes.data
      else ElMessage.error(vendorRes.message || '廠商清單載入失敗')
      if (categoryRes.result && categoryRes.data) categories.value = categoryRes.data
      else ElMessage.error(categoryRes.message || '分類清單載入失敗')
      if (optionsRes.result && optionsRes.data) {
        channelOptions.value = optionsRes.data.nutrition.vendor_channels
      }
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '廠商與分類載入失敗')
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
      await fetchAll()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, failMessage)
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const remove = (
    label: string,
    run: () => Promise<{ result: boolean; message?: string }>,
  ): Promise<boolean> =>
    confirmAndDelete(
      async () => {
        const response = await run()
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
      },
      {
        message: `確定要刪除「${label}」嗎？若仍有食物使用會被拒絕，請改為停用。`,
        errorFallback: '刪除失敗，仍有食物使用時請改為停用',
        afterSuccess: fetchAll,
      },
    )

  return {
    isLoading,
    isSubmitting,
    vendors,
    categories,
    channelOptions,
    fetchAll,
    createVendor: (data) =>
      submit(() => adminFoodVendorAPI.create(data), '廠商已新增', '新增廠商失敗'),
    updateVendor: (id, data) =>
      submit(() => adminFoodVendorAPI.update(id, data), '廠商已更新', '更新廠商失敗'),
    deleteVendor: (vendor) => remove(vendor.name, () => adminFoodVendorAPI.delete(vendor.id)),
    createCategory: (data) =>
      submit(() => adminFoodCategoryAPI.create(data), '分類已新增', '新增分類失敗'),
    updateCategory: (id, data) =>
      submit(() => adminFoodCategoryAPI.update(id, data), '分類已更新', '更新分類失敗'),
    deleteCategory: (category) =>
      remove(category.name, () => adminFoodCategoryAPI.delete(category.id)),
  }
}
