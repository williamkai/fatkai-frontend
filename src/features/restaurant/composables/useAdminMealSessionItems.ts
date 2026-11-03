import type { ComputedRef, Ref } from 'vue'

import { useBaseList } from '@/composables/useBaseList'
import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'

import { adminMealSessionAPI, adminMealSessionItemAPI } from '../api'
import type { MealSessionItemRead, MealSessionRead } from '../types'
import {
  addedMenuItemIds,
  canRemove,
  capacityMin,
  getMealSessionItemActions,
  isAtLimit,
  parseMealSessionId,
  type MealSessionItemActions,
} from '../utils/mealSessionItems'

export interface UseAdminMealSessionItemsReturn {
  session: Ref<MealSessionRead | null>
  items: Ref<MealSessionItemRead[]>
  capacityDrafts: Ref<Record<number, number | undefined>>
  isLoading: ComputedRef<boolean>
  loadError: ComputedRef<boolean>
  isSubmitting: Ref<boolean>
  isReadOnly: ComputedRef<boolean>
  atLimit: ComputedRef<boolean>
  addedIds: ComputedRef<Set<number>>
  actions: ComputedRef<MealSessionItemActions | null>
  showAddDialog: Ref<boolean>
  fetchData: () => Promise<void>
  openAdd: () => void
  addItem: (menuItemId: number, capacity: number) => Promise<boolean>
  updateCapacity: (item: MealSessionItemRead) => Promise<boolean>
  toggleOpen: (item: MealSessionItemRead, value: boolean) => Promise<boolean>
  removeItem: (item: MealSessionItemRead) => Promise<boolean>
  publishSession: () => Promise<boolean>
  closeSession: () => Promise<boolean>
  cancelSession: () => Promise<boolean>
}

const SESSION_NOT_FOUND = '訂購餐次不存在或已刪除'

const reportApiError = (error: unknown, fallback: string): void => {
  if (error instanceof AppError) showComposableApiErrorToast(error, fallback)
  else {
    console.error(fallback, error)
    ElMessage.error(fallback)
  }
}

export function useAdminMealSessionItems(): UseAdminMealSessionItemsReturn {
  const route = useRoute()
  const router = useRouter()
  const session = ref<MealSessionRead | null>(null)
  const sessionLoading = ref(false)
  const sessionLoadError = ref(false)
  const isSubmitting = ref(false)
  const showAddDialog = ref(false)
  const capacityDrafts = ref<Record<number, number | undefined>>({})
  let loadGeneration = 0
  let redirecting = false
  let disposed = false
  const sessionId = (): number | null => parseMealSessionId(route.params.id)

  const leaveMissingSession = async (error: unknown): Promise<void> => {
    if (redirecting) return
    redirecting = true
    showComposableApiErrorToast(error, SESSION_NOT_FOUND)
    showAddDialog.value = false
    await router.replace({ name: 'admin-restaurant-sessions' })
  }

  const base = useBaseList<MealSessionItemRead, { page?: number }>(
    {
      list: async () => {
        const id = sessionId()
        if (id === null) throw new Error('Invalid meal session id')
        try {
          const response = await adminMealSessionItemAPI.list(id)
          // API 回傳完整陣列；只在這裡轉接 useBaseList，畫面不分頁。
          return {
            ...response,
            data: {
              items: response.result ? response.data : [],
              total: response.result ? response.data.length : 0,
              page: 1,
              per_page: 50,
              total_pages: 1,
            },
          }
        } catch (error: unknown) {
          if (
            !disposed &&
            id === sessionId() &&
            error instanceof AppError &&
            error.status === 404
          ) {
            await leaveMissingSession(error)
          }
          throw error
        }
      },
    },
    {},
  )
  const items = base.list
  const isLoading = computed<boolean>(() => sessionLoading.value || base.isLoading.value)
  const loadError = computed<boolean>(() => sessionLoadError.value || base.loadError.value)
  const isReadOnly = computed<boolean>(() => !session.value || session.value.status === 'cancelled')
  const atLimit = computed<boolean>(() => isAtLimit(items.value))
  const addedIds = computed<Set<number>>(() => addedMenuItemIds(items.value))
  const actions = computed<MealSessionItemActions | null>(() =>
    session.value ? getMealSessionItemActions(session.value, items.value, Date.now()) : null,
  )
  const canWrite = (): boolean =>
    !disposed && !redirecting && !isReadOnly.value && !isLoading.value && !loadError.value

  watch(
    items,
    (value) => {
      capacityDrafts.value = Object.fromEntries(value.map((item) => [item.id, item.capacity]))
    },
    { flush: 'sync' },
  )

  const fetchData = async (): Promise<void> => {
    const id = sessionId()
    if (id === null) {
      await router.replace({ name: 'admin-restaurant-sessions' })
      return
    }
    const generation = ++loadGeneration
    sessionLoading.value = true
    const fetchSession = async (): Promise<void> => {
      try {
        const response = await adminMealSessionAPI.getById(id)
        if (disposed || generation !== loadGeneration) return
        sessionLoadError.value = !response.result
        if (response.result) {
          session.value = response.data
          if (response.data.status === 'cancelled') showAddDialog.value = false
        } else ElMessage.error(response.message || '讀取訂購餐次失敗')
      } catch (error: unknown) {
        if (disposed || generation !== loadGeneration) return
        sessionLoadError.value = true
        if (error instanceof AppError && error.status === 404) await leaveMissingSession(error)
        else reportApiError(error, '讀取訂購餐次失敗')
      }
    }
    await Promise.all([fetchSession(), base.fetchData()])
    if (!disposed && generation === loadGeneration) {
      capacityDrafts.value = Object.fromEntries(items.value.map((item) => [item.id, item.capacity]))
      sessionLoading.value = false
    }
  }

  const handleWriteError = async (error: unknown, fallback: string): Promise<void> => {
    if (error instanceof AppError && error.status === 404 && error.message === SESSION_NOT_FOUND) {
      await leaveMissingSession(error)
      return
    }
    reportApiError(error, fallback)
    if (error instanceof AppError && (error.status === 404 || error.status === 409))
      await fetchData()
  }

  const submit = async <T>(
    run: (id: number) => Promise<ApiResponse<T>>,
    apply: (data: T) => void,
    success: string,
    fallback: string,
    confirm?: () => Promise<unknown>,
  ): Promise<boolean> => {
    const id = sessionId()
    if (id === null || !canWrite() || isSubmitting.value) return false
    isSubmitting.value = true
    try {
      if (confirm) await confirm()
      if (disposed || id !== sessionId()) return false
      const response = await run(id)
      if (disposed || id !== sessionId()) return false
      if (!response.result) {
        ElMessage.error(response.message || fallback)
        return false
      }
      apply(response.data)
      ElMessage.success(success)
      return true
    } catch (error: unknown) {
      if (!disposed && id === sessionId() && error !== 'cancel' && error !== 'close') {
        await handleWriteError(error, fallback)
      }
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const replaceItem = (fresh: MealSessionItemRead): void => {
    items.value = items.value.map((item) => (item.id === fresh.id ? fresh : item))
  }
  const applySession = (fresh: MealSessionRead): void => {
    session.value = fresh
    if (fresh.status === 'cancelled') showAddDialog.value = false
  }
  const openAdd = (): void => {
    if (canWrite() && !isSubmitting.value && !atLimit.value) showAddDialog.value = true
  }
  const addItem = async (menuItemId: number, capacity: number): Promise<boolean> => {
    if (
      atLimit.value ||
      addedIds.value.has(menuItemId) ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 9999
    )
      return false
    return submit(
      (id) => adminMealSessionItemAPI.add(id, { menu_item_id: menuItemId, capacity }),
      (fresh) => {
        items.value = [...items.value, fresh]
        showAddDialog.value = false
      },
      '菜色已加入訂購餐次',
      '加入菜色失敗',
    )
  }
  const updateCapacity = async (item: MealSessionItemRead): Promise<boolean> => {
    const capacity = capacityDrafts.value[item.id]
    if (capacity === item.capacity) return false
    if (
      capacity === undefined ||
      !Number.isInteger(capacity) ||
      capacity < capacityMin(item) ||
      capacity > 9999
    ) {
      capacityDrafts.value[item.id] = item.capacity
      return false
    }
    const ok = await submit(
      (id) => adminMealSessionItemAPI.update(id, item.id, { capacity }),
      replaceItem,
      '餐次備料量已更新',
      '更新餐次備料量失敗',
    )
    if (!ok) capacityDrafts.value[item.id] = items.value.find((row) => row.id === item.id)?.capacity
    return ok
  }
  const toggleOpen = (item: MealSessionItemRead, value: boolean): Promise<boolean> => {
    if (value === item.is_open_for_new) return Promise.resolve(false)
    return submit(
      (id) => adminMealSessionItemAPI.update(id, item.id, { is_open_for_new: value }),
      replaceItem,
      value ? '菜色已開放新增' : '菜色已停止新增',
      '切換開放新增失敗',
    )
  }
  const removeItem = (item: MealSessionItemRead): Promise<boolean> => {
    if (!canRemove(item)) return Promise.resolve(false)
    return submit(
      (id) => adminMealSessionItemAPI.remove(id, item.id),
      () => {
        items.value = items.value.filter((row) => row.id !== item.id)
      },
      '菜色已移除',
      '移除菜色失敗',
      () =>
        ElMessageBox.confirm(`確定要從此訂購餐次移除「${item.menu_item.name}」嗎？`, '移除菜色', {
          type: 'warning',
          confirmButtonText: '確定移除',
          cancelButtonText: '返回',
        }),
    )
  }
  const publishSession = (): Promise<boolean> => {
    if (!actions.value?.publish || actions.value.publishDisabled) return Promise.resolve(false)
    return submit(
      adminMealSessionAPI.publish,
      applySession,
      session.value?.status === 'closed' ? '訂購餐次已重新開放' : '訂購餐次已發布',
      '發布訂購餐次失敗',
    )
  }
  const closeSession = (): Promise<boolean> => {
    if (!actions.value?.close) return Promise.resolve(false)
    return submit(adminMealSessionAPI.close, applySession, '訂購餐次已收單', '收單失敗')
  }
  const cancelSession = (): Promise<boolean> => {
    if (!actions.value?.cancel) return Promise.resolve(false)
    return submit(
      adminMealSessionAPI.cancel,
      applySession,
      '訂購餐次已取消',
      '取消訂購餐次失敗',
      () =>
        ElMessageBox.confirm(
          '取消後不能再修改，同一天同一餐可以另建新的。顧客在這一餐的購物車會一併結束。',
          '取消訂購餐次',
          {
            type: 'warning',
            confirmButtonText: '確定取消',
            cancelButtonText: '返回',
          },
        ),
    )
  }

  onMounted(() => {
    void fetchData()
  })
  watch(
    () => route.params.id,
    () => {
      redirecting = false
      session.value = null
      items.value = []
      showAddDialog.value = false
      void fetchData()
    },
  )
  onUnmounted(() => {
    disposed = true
    loadGeneration += 1
  })

  return {
    session,
    items,
    capacityDrafts,
    isLoading,
    loadError,
    isSubmitting,
    isReadOnly,
    atLimit,
    addedIds,
    actions,
    showAddDialog,
    fetchData,
    openAdd,
    addItem,
    updateCapacity,
    toggleOpen,
    removeItem,
    publishSession,
    closeSession,
    cancelSession,
  }
}
