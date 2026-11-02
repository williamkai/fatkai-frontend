import type { ComputedRef, Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminRestaurantSettingsAPI } from '../api'
import type {
  RestaurantSettingsField,
  RestaurantSettingsFormValue,
  RestaurantSettingsRead,
} from '../types'
import {
  invalidSettingFields,
  isSettingsFormDirty,
  toRestaurantSettingsForm,
  toRestaurantSettingsPatch,
} from '../utils/restaurantSettings'

export interface UseAdminRestaurantSettingsReturn {
  /** 最後一次讀到或存檔成功的值；讀取失敗時為 null，畫面不顯示預設值 */
  settings: Ref<RestaurantSettingsRead | null>
  form: Ref<RestaurantSettingsFormValue>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSaving: Ref<boolean>
  invalidFields: ComputedRef<Set<RestaurantSettingsField>>
  isDirty: ComputedRef<boolean>
  canSave: ComputedRef<boolean>
  fetchData: () => Promise<void>
  save: () => Promise<boolean>
  reset: () => void
}

const reportApiError = (error: unknown, fallback: string): void => {
  if (error instanceof AppError) showComposableApiErrorToast(error, fallback)
  else {
    console.error(fallback, error)
    ElMessage.error(fallback)
  }
}

export function useAdminRestaurantSettings(): UseAdminRestaurantSettingsReturn {
  const settings = ref<RestaurantSettingsRead | null>(null)
  const form = ref<RestaurantSettingsFormValue>({
    cart_hold_minutes: undefined,
    payment_grace_minutes: undefined,
    max_active_carts_per_user: undefined,
    max_cart_quantity_per_user: undefined,
  })
  const isLoading = ref(false)
  const loadError = ref(false)
  const isSaving = ref(false)
  let disposed = false

  const invalidFields = computed<Set<RestaurantSettingsField>>(() =>
    invalidSettingFields(form.value),
  )
  const isDirty = computed<boolean>(() =>
    settings.value ? isSettingsFormDirty(settings.value, form.value) : false,
  )
  const canSave = computed<boolean>(
    () =>
      settings.value !== null &&
      isDirty.value &&
      invalidFields.value.size === 0 &&
      !isLoading.value &&
      !isSaving.value,
  )

  const apply = (fresh: RestaurantSettingsRead): void => {
    settings.value = fresh
    form.value = toRestaurantSettingsForm(fresh)
  }

  const fetchData = async (): Promise<void> => {
    if (isLoading.value) return
    isLoading.value = true
    loadError.value = false
    try {
      const response = await adminRestaurantSettingsAPI.get()
      if (disposed) return
      if (response.result) apply(response.data)
      else {
        loadError.value = true
        ElMessage.error(response.message || '讀取餐廳設定失敗')
      }
    } catch (error: unknown) {
      if (disposed) return
      loadError.value = true
      reportApiError(error, '讀取餐廳設定失敗')
    } finally {
      if (!disposed) isLoading.value = false
    }
  }

  const save = async (): Promise<boolean> => {
    if (!canSave.value || !settings.value) return false
    const patch = toRestaurantSettingsPatch(settings.value, form.value)
    isSaving.value = true
    try {
      const response = await adminRestaurantSettingsAPI.update(patch)
      if (disposed) return false
      if (!response.result) {
        ElMessage.error(response.message || '儲存餐廳設定失敗')
        return false
      }
      // 用回傳值更新整張表單：別的管理員改過的欄位也一併顯示（K7）。
      apply(response.data)
      ElMessage.success('餐廳設定已更新')
      return true
    } catch (error: unknown) {
      // 422 等錯誤已由全域 handleError 顯示，這裡只補沒顯示過的；表單保留使用者的輸入（K8）。
      if (!disposed) reportApiError(error, '儲存餐廳設定失敗')
      return false
    } finally {
      if (!disposed) isSaving.value = false
    }
  }

  const reset = (): void => {
    if (settings.value && !isSaving.value) form.value = toRestaurantSettingsForm(settings.value)
  }

  onMounted(() => {
    void fetchData()
  })
  onUnmounted(() => {
    disposed = true
  })

  return {
    settings,
    form,
    isLoading,
    loadError,
    isSaving,
    invalidFields,
    isDirty,
    canSave,
    fetchData,
    save,
    reset,
  }
}
