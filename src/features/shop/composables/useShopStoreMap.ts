import type { Ref } from 'vue'
import { shopStoreMapAPI } from '../api'
import type {
  SelectedStoreRead,
  ShopCheckoutDraft,
  StoreBrand,
  StoreMapSessionRead,
} from '../types'
import { isShopNotFound, shopErrorMessage, unwrapShopResponse } from '../utils/checkoutErrors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { useShopCheckoutDraft } from './useShopCheckoutDraft'

export interface UseShopStoreMapReturn {
  session: Ref<StoreMapSessionRead | null>
  isLoading: Ref<boolean>
  notice: Ref<string>
  openMap: (brand: StoreBrand, draft: ShopCheckoutDraft) => Promise<void>
  consumeReturn: () => Promise<SelectedStoreRead | null>
}

export function useShopStoreMap(): UseShopStoreMapReturn {
  const route = useRoute()
  const router = useRouter()
  const draftStorage = useShopCheckoutDraft()
  const session = ref<StoreMapSessionRead | null>(null)
  const isLoading = ref(false)
  const notice = ref('')
  let consumed = false
  let active = true
  const openMap = async (brand: StoreBrand, draft: ShopCheckoutDraft): Promise<void> => {
    if (isLoading.value || brand === 'ok_mart') return
    notice.value = ''
    session.value = null
    isLoading.value = true
    try {
      const result = unwrapShopResponse(await shopStoreMapAPI.create(brand))
      if (!active) return
      if (!draftStorage.save(draft)) {
        notice.value = '無法儲存結帳草稿，請允許此網站使用工作階段儲存空間後再選擇門市。'
        return
      }
      session.value = result
    } catch (error: unknown) {
      if (!active) return
      notice.value = shopErrorMessage(error, '門市地圖暫時無法開啟，請稍後再試。')
      showComposableApiErrorToast(error, notice.value)
    } finally {
      if (active) isLoading.value = false
    }
  }
  const consumeReturn = async (): Promise<SelectedStoreRead | null> => {
    if (consumed) return null
    consumed = true
    const token = route.query.store_map_token
    const hasError = route.query.store_map_error !== undefined
    if (token === undefined && !hasError) return null
    const query = { ...route.query }
    delete query.store_map_token
    delete query.store_map_error
    try {
      await router.replace({ path: route.path, query, hash: route.hash })
      if (!active) return null
      if (hasError || typeof token !== 'string' || !token) {
        notice.value = '門市選擇已失效，請重新選擇門市。'
        return null
      }
      return unwrapShopResponse(await shopStoreMapAPI.get(token))
    } catch (error: unknown) {
      if (!active) return null
      notice.value = isShopNotFound(error)
        ? '門市選擇已失效，請重新選擇門市。'
        : shopErrorMessage(error, '無法取得門市選擇結果，請重新選擇門市。')
      showComposableApiErrorToast(error, notice.value, {
        silentCodes: ['SHOP_STORE_MAP_NOT_FOUND', 'RES_NOT_FOUND'],
      })
      return null
    }
  }
  onUnmounted((): void => {
    active = false
  })
  return { session, isLoading, notice, openMap, consumeReturn }
}
