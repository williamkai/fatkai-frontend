import type { ComputedRef, Ref } from 'vue'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast, showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { shopShippingAddressAPI } from '../api'
import type {
  SelectedStoreRead,
  ShippingAddressCreate,
  ShippingAddressRead,
  ShippingMethodPublicRead,
} from '../types'
import { isShopNotFound, shopErrorMessage, unwrapShopResponse } from '../utils/checkoutErrors'

export interface UseShopShippingAddressReturn {
  addresses: Ref<ShippingAddressRead[]>
  selectedAddressId: Ref<number | null>
  selectedAddress: ComputedRef<ShippingAddressRead | null>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  notice: Ref<string>
  editorVisible: Ref<boolean>
  editingAddress: Ref<ShippingAddressRead | null>
  pickedStore: Ref<SelectedStoreRead | null>
  reload: (preserveSelection?: boolean) => Promise<void>
  openCreate: () => void
  openEdit: (address: ShippingAddressRead) => void
  openStore: (store: SelectedStoreRead) => void
  save: (data: ShippingAddressCreate) => Promise<void>
  remove: (address: ShippingAddressRead) => Promise<void>
  setDefault: (address: ShippingAddressRead) => Promise<void>
}

export function useShopShippingAddress(
  method: ComputedRef<ShippingMethodPublicRead | null>,
  onStaleShipping?: () => Promise<void>,
): UseShopShippingAddressReturn {
  const addresses = ref<ShippingAddressRead[]>([])
  const selectedAddressId = ref<number | null>(null)
  const selectedAddress = computed<ShippingAddressRead | null>(
    () =>
      addresses.value.find(
        (address: ShippingAddressRead): boolean => address.id === selectedAddressId.value,
      ) ?? null,
  )
  const isLoading = ref(false)
  const isSaving = ref(false)
  const notice = ref('')
  const editorVisible = ref(false)
  const editingAddress = ref<ShippingAddressRead | null>(null)
  const pickedStore = ref<SelectedStoreRead | null>(null)
  let version = 0
  let active = true
  const reload = async (preserveSelection = true): Promise<void> => {
    const request = ++version
    const current = method.value
    const previousId = preserveSelection ? selectedAddressId.value : null
    selectedAddressId.value = null
    addresses.value = []
    notice.value = ''
    isLoading.value = false
    if (!current) return
    isLoading.value = true
    try {
      const result = unwrapShopResponse(
        await shopShippingAddressAPI.list({
          kind: current.kind,
          ...(current.store_brand ? { store_brand: current.store_brand } : {}),
        }),
      )
      if (request !== version) return
      addresses.value = result
      selectedAddressId.value =
        result.find((address: ShippingAddressRead): boolean => address.id === previousId)?.id ??
        result.find((address: ShippingAddressRead): boolean => address.is_default)?.id ??
        null
    } catch (error: unknown) {
      if (request !== version) return
      notice.value = shopErrorMessage(error, '收件資料載入失敗，請重試。')
      showComposableApiErrorToast(error, notice.value)
    } finally {
      if (request === version) isLoading.value = false
    }
  }
  const openCreate = (): void => {
    editingAddress.value = null
    pickedStore.value = null
    editorVisible.value = true
  }
  const openEdit = (address: ShippingAddressRead): void => {
    editingAddress.value = address
    pickedStore.value =
      address.kind === 'store_pickup' && address.store_brand
        ? {
            store_brand: address.store_brand,
            store_id: address.store_id ?? '',
            store_name: address.store_name ?? '',
            store_address: address.store_address ?? '',
          }
        : null
    editorVisible.value = true
  }
  const openStore = (store: SelectedStoreRead): void => {
    editingAddress.value = null
    pickedStore.value = store
    editorVisible.value = true
  }
  const addressError = async (error: unknown): Promise<void> => {
    if (
      isShopNotFound(error) ||
      (error instanceof AppError && error.code === 'SHOP_SHIPPING_MISMATCH')
    ) {
      if (onStaleShipping) await onStaleShipping()
      else await reload(false)
      if (active) notice.value = '收件資料已變更或失效，請重新選擇。'
      return
    }
    notice.value = shopErrorMessage(error, '收件資料儲存失敗，請檢查欄位後重試。')
    showComposableApiErrorToast(error, notice.value)
  }
  const save = async (data: ShippingAddressCreate): Promise<void> => {
    if (isSaving.value || !method.value) return
    const methodId = method.value.id
    const editing = editingAddress.value
    isSaving.value = true
    notice.value = ''
    try {
      // 門市編輯只更新收件人；更換門市必須重新選店。
      const response = editing
        ? await shopShippingAddressAPI.update(
            editing.id,
            data.kind === 'store_pickup'
              ? { recipient_name: data.recipient_name, recipient_phone: data.recipient_phone }
              : {
                  recipient_name: data.recipient_name,
                  recipient_phone: data.recipient_phone,
                  postal_code: data.postal_code,
                  city: data.city,
                  district: data.district,
                  address_line: data.address_line,
                  is_default: data.is_default,
                },
          )
        : await shopShippingAddressAPI.create(data)
      const saved = unwrapShopResponse(response)
      if (!active || method.value?.id !== methodId) return
      editorVisible.value = false
      await reload()
      if (
        active &&
        method.value?.id === methodId &&
        addresses.value.some((address: ShippingAddressRead): boolean => address.id === saved.id)
      )
        selectedAddressId.value = saved.id
    } catch (error: unknown) {
      if (active && method.value?.id === methodId) await addressError(error)
    } finally {
      if (active) isSaving.value = false
    }
  }
  const remove = async (address: ShippingAddressRead): Promise<void> => {
    if (isSaving.value) return
    const methodId = method.value?.id
    try {
      await ElMessageBox.confirm('確定要刪除此筆收件資料嗎？', '刪除收件資料', {
        confirmButtonText: '刪除',
        cancelButtonText: '取消',
        type: 'warning',
        distinguishCancelAndClose: true,
      })
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close')
        showUnexpectedErrorToast(error, '無法開啟刪除確認')
      return
    }
    if (!active || method.value?.id !== methodId || isSaving.value) return
    isSaving.value = true
    try {
      unwrapShopResponse(await shopShippingAddressAPI.delete(address.id))
      if (active && method.value?.id === methodId) await reload()
    } catch (error: unknown) {
      if (active && method.value?.id === methodId) await addressError(error)
    } finally {
      if (active) isSaving.value = false
    }
  }
  const setDefault = async (address: ShippingAddressRead): Promise<void> => {
    if (isSaving.value) return
    const methodId = method.value?.id
    isSaving.value = true
    try {
      unwrapShopResponse(await shopShippingAddressAPI.update(address.id, { is_default: true }))
      if (active && method.value?.id === methodId) await reload()
    } catch (error: unknown) {
      if (active && method.value?.id === methodId) await addressError(error)
    } finally {
      if (active) isSaving.value = false
    }
  }
  watch(
    method,
    (): void => {
      editorVisible.value = false
      void reload(false)
    },
    { flush: 'sync' },
  )
  onUnmounted((): void => {
    active = false
    version += 1
  })
  return {
    addresses,
    selectedAddressId,
    selectedAddress,
    isLoading,
    isSaving,
    notice,
    editorVisible,
    editingAddress,
    pickedStore,
    reload,
    openCreate,
    openEdit,
    openStore,
    save,
    remove,
    setDefault,
  }
}
