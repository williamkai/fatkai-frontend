import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import type { ApiResponse } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { todayTpeYmd } from '@/core/utils/date'

import { adminMealSessionAPI } from '../api'
import { MEAL_SESSION_PAGE_SIZE } from '../constants/mealSession'
import type {
  MealSessionCreate,
  MealSessionQueryParams,
  MealSessionRead,
  MealSessionUpdate,
} from '../types'

export type MealSessionWriteResult = 'ok' | 'not_found' | 'failed'

export interface UseAdminMealSessionsReturn {
  sessions: Ref<MealSessionRead[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSubmitting: Ref<boolean>
  queryParams: MealSessionQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  getSession: (id: number) => Promise<MealSessionRead | null>
  createSession: (data: MealSessionCreate) => Promise<MealSessionWriteResult>
  updateSession: (id: number, data: MealSessionUpdate) => Promise<MealSessionWriteResult>
  publishSession: (session: MealSessionRead) => Promise<MealSessionWriteResult>
  closeSession: (session: MealSessionRead) => Promise<MealSessionWriteResult>
  cancelSession: (session: MealSessionRead) => Promise<MealSessionWriteResult>
  deleteSession: (session: MealSessionRead) => Promise<boolean>
}

export function toMealSessionListParams(params: MealSessionQueryParams): MealSessionQueryParams {
  const { start_date, end_date, status, meal_type, ...rest } = params
  return {
    ...rest,
    ...(start_date ? { start_date } : {}),
    ...(end_date ? { end_date } : {}),
    ...(status ? { status } : {}),
    ...(meal_type ? { meal_type } : {}),
  }
}

const isNotFound = (error: unknown): boolean => error instanceof AppError && error.status === 404

export function useAdminMealSessions(): UseAdminMealSessionsReturn {
  const {
    list: sessions,
    total,
    isLoading,
    loadError,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
  } = useBaseList<MealSessionRead, MealSessionQueryParams>(
    {
      list: (params) => adminMealSessionAPI.list(toMealSessionListParams(params)),
      delete: adminMealSessionAPI.delete,
    },
    {
      page: 1,
      per_page: MEAL_SESSION_PAGE_SIZE,
      start_date: todayTpeYmd(),
      end_date: undefined,
      status: null,
      meal_type: null,
      order: 'asc',
    },
  )
  const isSubmitting = ref(false)

  const handleWriteError = (error: unknown, fallback: string): void => {
    showComposableApiErrorToast(error, fallback)
    if (error instanceof AppError && (error.status === 404 || error.status === 409)) {
      void fetchData()
    }
  }

  const submit = async (
    run: () => Promise<ApiResponse<MealSessionRead>>,
    successMessage: string,
    failMessage: string,
  ): Promise<MealSessionWriteResult> => {
    if (isSubmitting.value) return 'failed'
    isSubmitting.value = true
    try {
      const response = await run()
      if (!response.result) {
        ElMessage.error(response.message || failMessage)
        return 'failed'
      }
      sessions.value = sessions.value.map((session) =>
        session.id === response.data.id ? response.data : session,
      )
      ElMessage.success(successMessage)
      void fetchData()
      return 'ok'
    } catch (error: unknown) {
      handleWriteError(error, failMessage)
      return isNotFound(error) ? 'not_found' : 'failed'
    } finally {
      isSubmitting.value = false
    }
  }

  const getSession = async (id: number): Promise<MealSessionRead | null> => {
    try {
      const response = await adminMealSessionAPI.getById(id)
      if (!response.result) {
        ElMessage.error(response.message || '讀取訂購餐次失敗')
        return null
      }
      return response.data
    } catch (error: unknown) {
      handleWriteError(error, '讀取訂購餐次失敗')
      return null
    }
  }

  const createSession = (data: MealSessionCreate): Promise<MealSessionWriteResult> =>
    submit(() => adminMealSessionAPI.create(data), '訂購餐次已新增', '新增訂購餐次失敗')

  const updateSession = (id: number, data: MealSessionUpdate): Promise<MealSessionWriteResult> =>
    submit(() => adminMealSessionAPI.update(id, data), '訂購餐次已更新', '更新訂購餐次失敗')

  const publishSession = (session: MealSessionRead): Promise<MealSessionWriteResult> =>
    submit(
      () => adminMealSessionAPI.publish(session.id),
      session.status === 'closed' ? '訂購餐次已重新開放' : '訂購餐次已發布',
      '發布訂購餐次失敗',
    )

  const closeSession = (session: MealSessionRead): Promise<MealSessionWriteResult> =>
    submit(() => adminMealSessionAPI.close(session.id), '訂購餐次已收單', '收單失敗')

  const cancelSession = async (session: MealSessionRead): Promise<MealSessionWriteResult> => {
    if (isSubmitting.value) return 'failed'
    isSubmitting.value = true
    try {
      await ElMessageBox.confirm(
        '取消後不能再修改，同一天同一餐可以另建新的。顧客在這一餐的購物車會一併結束。',
        '取消訂購餐次',
        {
          type: 'warning',
          confirmButtonText: '確定取消',
          cancelButtonText: '返回',
        },
      )
    } catch (error: unknown) {
      if (error !== 'cancel' && error !== 'close') handleWriteError(error, '取消訂購餐次失敗')
      return 'failed'
    } finally {
      isSubmitting.value = false
    }
    return submit(
      () => adminMealSessionAPI.cancel(session.id),
      '訂購餐次已取消',
      '取消訂購餐次失敗',
    )
  }

  const deleteSession = async (session: MealSessionRead): Promise<boolean> => {
    if (isSubmitting.value) return false
    isSubmitting.value = true
    try {
      return await handleDelete(
        session.id,
        '確定要刪除這筆草稿訂購餐次嗎？',
        (error: unknown): void => handleWriteError(error, '刪除訂購餐次失敗'),
      )
    } finally {
      isSubmitting.value = false
    }
  }

  onMounted(() => {
    void fetchData()
  })

  return {
    sessions,
    total,
    isLoading,
    loadError,
    isSubmitting,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    getSession,
    createSession,
    updateSession,
    publishSession,
    closeSession,
    cancelSession,
    deleteSession,
  }
}
