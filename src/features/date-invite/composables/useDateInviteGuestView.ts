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
  const loadFailed = ref(false)

  const fetchView = async (): Promise<void> => {
    if (token === null) {
      notFound.value = true
      return
    }
    isLoading.value = true
    notFound.value = false
    loadFailed.value = false
    try {
      const res = await dateInviteGuestAPI.getView(token)
      if (res.result) viewData.value = res.data
      else loadFailed.value = true
    } catch (error) {
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') {
        notFound.value = true
      } else {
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
      showComposableApiErrorToast(error, '送出失敗')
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
      showComposableApiErrorToast(error, '送出失敗')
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
    loadFailed,
    fetchView,
    submitResponse,
    submitAttend,
    submitRsvp,
  }
}
