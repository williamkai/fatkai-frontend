import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateInviteGuestAPI } from '../api'
import type { GuestResponseSubmitData, GuestRsvpData, GuestViewData } from '../types'

export interface UseDateInviteGuestViewReturn {
  viewData: Ref<GuestViewData | null>
  isLoading: Ref<boolean>
  isSubmitting: Ref<boolean>
  notFound: Ref<boolean>
  /** 連結有效但載入失敗（暫時性錯誤）：頁面顯示重試入口，與「連結無效」分開 */
  loadFailed: Ref<boolean>
  fetchView: () => Promise<void>
  submitResponse: (data: GuestResponseSubmitData) => Promise<boolean>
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
    submitRsvp,
  }
}
