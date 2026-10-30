import type { Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateInviteAPI } from '../api'
import type {
  CreateGuestData,
  DateInviteTimePeriod,
  FinalizeData,
  Invite,
  InviteLocationInput,
  UpdateFinalizedLocationData,
  UpdateInviteData,
  UpdateInviteLocationsData,
} from '../types'
import { buildGuestLink } from '../utils/guestToken'
import { isAvailableRangeValid, isAwareIsoDateTime } from '../utils/inviteDateTime'

export interface UseDateInviteDetailReturn {
  invite: Ref<Invite | null>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  /** 載入邀請失敗（讓頁面顯示錯誤狀態與重試入口，不是空白頁） */
  loadFailed: Ref<boolean>
  fetchInvite: () => Promise<void>
  addGuest: (data: CreateGuestData) => Promise<boolean>
  removeGuest: (guestId: number) => Promise<boolean>
  updateInvite: (data: UpdateInviteData) => Promise<boolean>
  updateInviteLocations: (data: UpdateInviteLocationsData) => Promise<boolean>
  addInviteLocation: (data: InviteLocationInput) => Promise<boolean>
  removeInviteLocation: (inviteLocationId: number) => Promise<boolean>
  finalizeInvite: (data: FinalizeData) => Promise<boolean>
  /** 定案後修正快照圖片；成功後重新載入邀請讓畫面取到新快照 */
  updateFinalizedLocationImage: (data: UpdateFinalizedLocationData) => Promise<boolean>
  /** 定案表單送出：欄位未選齊時在這裡提示並回傳 false（回饋歸 composable，View 只傳表單狀態） */
  submitFinalize: (form: FinalizeFormState) => Promise<boolean>
  copyGuestLink: (token: string) => Promise<void>
}

export interface FinalizeFormState {
  locationId: number | null
  date: string | null
  period: DateInviteTimePeriod | null
}

export function useDateInviteDetail(inviteId: number): UseDateInviteDetailReturn {
  const invite = ref<Invite | null>(null)
  const isLoading = ref(false)
  const isSaving = ref(false)
  const loadFailed = ref(false)

  const fetchInvite = async (): Promise<void> => {
    isLoading.value = true
    loadFailed.value = false
    try {
      const res = await dateInviteAPI.getById(inviteId)
      if (res.result) invite.value = res.data
      else loadFailed.value = true
    } catch (error) {
      loadFailed.value = true
      showComposableApiErrorToast(error, '載入任務失敗')
    } finally {
      isLoading.value = false
    }
  }

  const addGuest = async (data: CreateGuestData): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await dateInviteAPI.addGuest(inviteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '新增受邀者失敗')
        return false
      }
      ElMessage.success('已新增受邀者')
      await fetchInvite()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '新增受邀者失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const removeGuest = async (guestId: number): Promise<boolean> => {
    return confirmAndDelete(
      async () => {
        const res = await dateInviteAPI.removeGuest(inviteId, guestId)
        return res.result
      },
      {
        message: '確定要移除這位受邀者嗎？連結會立即失效。',
        successMessage: '已移除',
        afterSuccess: () => {
          void fetchInvite()
        },
      },
    )
  }

  const updateInvite = async (data: UpdateInviteData): Promise<boolean> => {
    if (isSaving.value) return false
    if (
      (data.available_start_at !== undefined && !isAwareIsoDateTime(data.available_start_at)) ||
      (data.available_end_at !== undefined && !isAwareIsoDateTime(data.available_end_at))
    ) {
      ElMessage.error('可赴約時間必須包含時區')
      return false
    }
    if (data.expires_at !== undefined && !isAwareIsoDateTime(data.expires_at)) {
      ElMessage.error('邀請連結期限必須包含時區')
      return false
    }
    const startAt = data.available_start_at ?? invite.value?.available_start_at
    const endAt = data.available_end_at ?? invite.value?.available_end_at
    if (startAt && endAt && !isAvailableRangeValid(startAt, endAt)) {
      ElMessage.error('可赴約結束時間必須晚於開始時間')
      return false
    }
    isSaving.value = true
    try {
      const res = await dateInviteAPI.update(inviteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '更新失敗')
        return false
      }
      invite.value = res.data
      ElMessage.success('變更已儲存')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const updateInviteLocations = async (data: UpdateInviteLocationsData): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await dateInviteAPI.updateLocations(inviteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '更新候選地點失敗')
        return false
      }
      invite.value = res.data
      ElMessage.success('候選地點已更新')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新候選地點失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const updateFinalizedLocationImage = async (
    data: UpdateFinalizedLocationData,
  ): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await dateInviteAPI.updateFinalizedLocation(inviteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '更新圖片失敗')
        return false
      }
      ElMessage.success('圖片已更新')
      await fetchInvite()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新圖片失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const addInviteLocation = async (data: InviteLocationInput): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await dateInviteAPI.addLocation(inviteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '新增候選地點失敗')
        return false
      }
      invite.value = res.data
      ElMessage.success('已新增候選地點')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '新增候選地點失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const removeInviteLocation = async (inviteLocationId: number): Promise<boolean> => {
    return confirmAndDelete(
      async () => {
        const res = await dateInviteAPI.removeLocation(inviteId, inviteLocationId)
        if (!res.result) {
          ElMessage.error(res.message || '移除失敗')
          return false
        }
        invite.value = res.data
        return true
      },
      {
        message: '確定要移除這個候選地點嗎？已有訪客選擇此地點時會移除失敗。',
        successMessage: '已移除',
      },
    )
  }

  const finalizeInvite = async (data: FinalizeData): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await dateInviteAPI.finalize(inviteId, data)
      if (!res.result) {
        ElMessage.error(res.message || '定案失敗')
        return false
      }
      ElMessage.success('已定案')
      invite.value = res.data
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '定案失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  onMounted(() => fetchInvite())

  const submitFinalize = async (form: FinalizeFormState): Promise<boolean> => {
    if (!form.locationId || !form.date || !form.period) {
      ElMessage.error('請選擇地點、日期與時段')
      return false
    }
    return finalizeInvite({
      location_id: form.locationId,
      finalized_date: form.date,
      finalized_period: form.period,
    })
  }

  const copyGuestLink = async (token: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(buildGuestLink(window.location.origin, token))
      ElMessage.success('連結已複製')
    } catch {
      // 剪貼簿權限被拒或環境不支援：提示使用者手動複製（不是需要上報的錯誤）
      ElMessage.error('複製失敗，請手動複製')
    }
  }

  return {
    invite,
    isLoading,
    isSaving,
    loadFailed,
    fetchInvite,
    addGuest,
    removeGuest,
    updateInvite,
    updateInviteLocations,
    addInviteLocation,
    removeInviteLocation,
    finalizeInvite,
    updateFinalizedLocationImage,
    submitFinalize,
    copyGuestLink,
  }
}
