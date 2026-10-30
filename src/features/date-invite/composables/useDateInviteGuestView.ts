import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateInviteGuestAPI } from '../api'
import type { GuestResponseSubmitData, GuestRsvpData, GuestViewData, TimeSlot } from '../types'

export interface GuestAttendForm {
  locationId: number | null
  timeSlots: TimeSlot[]
  message: string | null
}

export interface UseDateInviteGuestViewReturn {
  viewData: Ref<GuestViewData | null>
  isLoading: Ref<boolean>
  isSubmitting: Ref<boolean>
  notFound: Ref<boolean>
  unavailableReason: Ref<'host_disabled' | 'maintenance' | null>
  /** 連結有效但載入失敗（暫時性錯誤）：頁面顯示重試入口，與「連結無效」分開 */
  loadFailed: Ref<boolean>
  fetchView: () => Promise<void>
  submitResponse: (data: GuestResponseSubmitData) => Promise<boolean>
  /** 出席表單送出：未選地點或時段時在這裡提示並回傳 false（回饋歸 composable，View 只傳表單狀態） */
  submitAttend: (form: GuestAttendForm) => Promise<boolean>
  submitRsvp: (data: GuestRsvpData) => Promise<boolean>
}

export function useDateInviteGuestView(token: string | null): UseDateInviteGuestViewReturn {
  const viewData = ref<GuestViewData | null>(null)
  const isLoading = ref(false)
  const isSubmitting = ref(false)
  const notFound = ref(false)
  const unavailableReason = ref<'host_disabled' | 'maintenance' | null>(null)
  const loadFailed = ref(false)

  // 三個訪客入口共用存取限制：改用整頁狀態，避免保留已無法操作的邀請內容或重複提示。
  const handleGuestAccessError = (error: unknown): boolean => {
    if (!(error instanceof AppError)) return false
    if (error.status === 404 && error.code === 'RES_NOT_FOUND') {
      notFound.value = true
      unavailableReason.value = null
    } else if (error.status === 401 && error.code === 'AUTH_FAILED') {
      notFound.value = false
      unavailableReason.value = 'host_disabled'
    } else if (error.status === 503 && error.code === 'MODULE_UNAVAILABLE') {
      notFound.value = false
      unavailableReason.value = 'maintenance'
    } else {
      return false
    }
    viewData.value = null
    loadFailed.value = false
    return true
  }

  const fetchView = async (): Promise<void> => {
    if (token === null) {
      notFound.value = true
      return
    }
    isLoading.value = true
    notFound.value = false
    unavailableReason.value = null
    loadFailed.value = false
    try {
      const res = await dateInviteGuestAPI.getView(token)
      if (res.result) viewData.value = res.data
      else loadFailed.value = true
    } catch (error) {
      if (!handleGuestAccessError(error)) {
        loadFailed.value = true
        showComposableApiErrorToast(error, '載入邀請內容失敗')
      }
    } finally {
      isLoading.value = false
    }
  }

  const submitResponse = async (data: GuestResponseSubmitData): Promise<boolean> => {
    if (token === null || isSubmitting.value) return false
    isSubmitting.value = true
    try {
      const res = await dateInviteGuestAPI.submitResponse(token, data)
      if (!res.result) {
        ElMessage.error(res.message || '送出失敗')
        return false
      }
      viewData.value = res.data
      ElMessage.success('已送出')
      return true
    } catch (error) {
      if (!handleGuestAccessError(error)) showComposableApiErrorToast(error, '送出失敗')
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  const submitAttend = async (form: GuestAttendForm): Promise<boolean> => {
    if (!form.locationId || form.timeSlots.length === 0) {
      ElMessage.error('請選擇地點與至少一個時段')
      return false
    }
    return submitResponse({
      attending: true,
      selected_location_id: form.locationId,
      selected_time_slots: form.timeSlots,
      message: form.message,
    })
  }

  const submitRsvp = async (data: GuestRsvpData): Promise<boolean> => {
    if (token === null || isSubmitting.value) return false
    isSubmitting.value = true
    try {
      const res = await dateInviteGuestAPI.rsvp(token, data)
      if (!res.result) {
        ElMessage.error(res.message || '送出失敗')
        return false
      }
      viewData.value = res.data
      ElMessage.success(data.attending ? '已確認出席' : '已取消出席')
      return true
    } catch (error) {
      if (!handleGuestAccessError(error)) showComposableApiErrorToast(error, '送出失敗')
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  onMounted(() => fetchView())

  return {
    viewData,
    isLoading,
    isSubmitting,
    notFound,
    unavailableReason,
    loadFailed,
    fetchView,
    submitResponse,
    submitAttend,
    submitRsvp,
  }
}
