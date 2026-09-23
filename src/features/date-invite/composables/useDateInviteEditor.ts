import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { dateInviteAPI, dateLocationAPI } from '../api'
import type { CreateInviteData, Invite, Location } from '../types'
import { isAvailableRangeValid } from '../utils/inviteDateTime'

export interface UseDateInviteEditorReturn {
  locationOptions: Ref<Location[]>
  isLoadingOptions: Ref<boolean>
  isSaving: Ref<boolean>
  fetchLocationOptions: () => Promise<void>
  createInvite: (data: CreateInviteData) => Promise<Invite | null>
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

  const createInvite = async (data: CreateInviteData): Promise<Invite | null> => {
    if (isSaving.value) return null
    if (!isAvailableRangeValid(data.available_start_at, data.available_end_at)) {
      ElMessage.error('可赴約結束時間必須晚於開始時間')
      return null
    }
    isSaving.value = true
    try {
      const res = await dateInviteAPI.create(data)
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
