import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { parseResourceRouteId } from '@/core/utils/routeId'
import { restaurantSessionAPI } from '../api'
import type { CustomerMealSessionMenuRead } from '../types'

export interface UseRestaurantSessionMenuReturn {
  menu: Ref<CustomerMealSessionMenuRead | null>
  isLoading: Ref<boolean>
  notFound: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
}

const LOAD_ERROR = '讀取餐次菜單失敗'
const MENU_ROUTE_NAME = 'restaurant-session-menu'

function reportApiError(error: unknown): void {
  if (error instanceof AppError) showComposableApiErrorToast(error, LOAD_ERROR)
  else {
    console.error(LOAD_ERROR, error)
    ElMessage.error(LOAD_ERROR)
  }
}

export function useRestaurantSessionMenu(): UseRestaurantSessionMenuReturn {
  const route = useRoute()
  const router = useRouter()
  const menu = ref<CustomerMealSessionMenuRead | null>(null)
  const isLoading = ref(false)
  const notFound = ref(false)
  const loadError = ref(false)
  let loadGeneration = 0
  let disposed = false

  const fetchData = async (): Promise<void> => {
    const generation = ++loadGeneration
    const id = parseResourceRouteId(route.params.id)
    menu.value = null
    notFound.value = false
    loadError.value = false
    if (id === null) {
      isLoading.value = false
      await router.replace({ name: 'restaurant-sessions', replace: true })
      return
    }
    isLoading.value = true
    try {
      const response = await restaurantSessionAPI.getMenu(id)
      if (disposed || generation !== loadGeneration) return
      if (response.result) menu.value = response.data
      else {
        loadError.value = true
        ElMessage.error(response.message || LOAD_ERROR)
      }
    } catch (error: unknown) {
      if (disposed || generation !== loadGeneration) return
      if (error instanceof AppError && error.status === 404) notFound.value = true
      else {
        loadError.value = true
        reportApiError(error)
      }
    } finally {
      if (!disposed && generation === loadGeneration) isLoading.value = false
    }
  }

  onMounted(() => {
    void fetchData()
  })
  watch(
    () => route.params.id,
    () => {
      // 離開菜單頁時 id 也會變成 undefined；只在仍停在菜單頁時重讀，避免把導覽拉回列表
      if (route.name !== MENU_ROUTE_NAME) return
      void fetchData()
    },
  )
  onUnmounted(() => {
    disposed = true
    loadGeneration += 1
  })

  return { menu, isLoading, notFound, loadError, fetchData }
}
