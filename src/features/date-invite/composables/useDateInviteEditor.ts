import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateInviteAPI, dateLocationAPI } from '../api'
import type { CreateInviteData, Invite, Location } from '../types'
import { isAvailableRangeValid, isAwareIsoDateTime } from '../utils/inviteDateTime'

export interface UseDateInviteEditorReturn {
  locationOptions: Ref<Location[]>
  isLoadingOptions: Ref<boolean>
  isSaving: Ref<boolean>
  fetchLocationOptions: () => Promise<void>
  /** isCuteStepsValid：可愛風格的對話步驟編輯器目前是否有效（由 View 讀取元件狀態後傳入） */
  createInvite: (
    data: CreateInviteData,
    options?: { isCuteStepsValid?: boolean },
  ) => Promise<Invite | null>
}

export function useDateInviteEditor(): UseDateInviteEditorReturn {
  const locationOptions = ref<Location[]>([])
  const isLoadingOptions = ref(false)
  const isSaving = ref(false)

  const fetchLocationOptions = async (): Promise<void> => {
    isLoadingOptions.value = true
    try {
      const res = await dateLocationAPI.list({ page: 1, per_page: 100 })
      if (res.result) locationOptions.value = res.data.items
    } catch (error) {
      showComposableApiErrorToast(error, '載入地點庫失敗')
    } finally {
      isLoadingOptions.value = false
    }
  }

  const createInvite = async (
    data: CreateInviteData,
    options: { isCuteStepsValid?: boolean } = {},
  ): Promise<Invite | null> => {
    if (isSaving.value) return null
    if (data.locations.length === 0) {
      ElMessage.error('請至少勾選一個候選地點')
      return null
    }
    if (data.style === 'cute' && options.isCuteStepsValid === false) {
      ElMessage.error('請完成可愛風格的對話步驟設定')
      return null
    }
    if (
      !isAwareIsoDateTime(data.available_start_at) ||
      !isAwareIsoDateTime(data.available_end_at)
    ) {
      ElMessage.error('可赴約時間必須包含時區')
      return null
    }
    if (!isAwareIsoDateTime(data.expires_at)) {
      ElMessage.error('邀請連結期限必須包含時區')
      return null
    }
    if (!isAvailableRangeValid(data.available_start_at, data.available_end_at)) {
      ElMessage.error('可赴約結束時間必須晚於開始時間')
      return null
    }
    // 同一地點重複會被後端以 422 拒絕；UI 的勾選本來就不會重複，這裡是防禦性去重（保留第一筆）
    const seenLocationIds = new Set<number>()
    const locations = data.locations.filter((item) => {
      if (seenLocationIds.has(item.location_id)) return false
      seenLocationIds.add(item.location_id)
      return true
    })
    isSaving.value = true
    try {
      const res = await dateInviteAPI.create({ ...data, locations })
      if (!res.result) {
        ElMessage.error(res.message || '建立失敗')
        return null
      }
      ElMessage.success('建立成功')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '建立失敗')
      return null
    } finally {
      isSaving.value = false
    }
  }

  onMounted(() => fetchLocationOptions())

  return { locationOptions, isLoadingOptions, isSaving, fetchLocationOptions, createInvite }
}
