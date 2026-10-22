import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { coachingInvitationAPI } from '../api'
import type { InvitationPreview, RelationshipDetail } from '../types'
import { clearJoinToken } from '@/core/utils/joinToken'

export interface UseCoachingJoinReturn {
  preview: Ref<InvitationPreview | null>
  accepted: Ref<RelationshipDetail | null>
  isLoading: Ref<boolean>
  isAccepting: Ref<boolean>
  /** 連結無效（未知、已撤銷、已過期、他人已使用一律同一種結果，後端不洩漏狀態） */
  notFound: Ref<boolean>
  /** 這是自己發出的邀請（後端 BIZ_RULE_VIOLATION）：連結沒問題，但不能自己接受，重試也不會成功 */
  isOwnInvitation: Ref<boolean>
  /** 連結可能有效但載入失敗（暫時性錯誤）：頁面顯示重試入口，與「連結無效」分開 */
  loadFailed: Ref<boolean>
  fetchPreview: () => Promise<void>
  accept: () => Promise<boolean>
}

/** 學員預覽並接受教練邀請；token 只走 body。接受時帶預覽看到的同意版本，文案更新（409）後會自動重新預覽。 */
export function useCoachingJoin(token: string | null): UseCoachingJoinReturn {
  const preview = ref<InvitationPreview | null>(null)
  const accepted = ref<RelationshipDetail | null>(null)
  const isLoading = ref(false)
  const isAccepting = ref(false)
  const notFound = ref(false)
  const loadFailed = ref(false)
  const isOwnInvitation = ref(false)

  const fetchPreview = async (): Promise<void> => {
    if (token === null) {
      notFound.value = true
      return
    }
    isLoading.value = true
    notFound.value = false
    loadFailed.value = false
    isOwnInvitation.value = false
    try {
      const res = await coachingInvitationAPI.preview(token)
      if (res.result) preview.value = res.data
      else loadFailed.value = true
    } catch (error) {
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') {
        notFound.value = true
        clearJoinToken()
      } else if (error instanceof AppError && error.code === 'BIZ_RULE_VIOLATION') {
        isOwnInvitation.value = true
        clearJoinToken()
      } else {
        loadFailed.value = true
        showComposableApiErrorToast(error, '載入邀請內容失敗')
      }
    } finally {
      isLoading.value = false
    }
  }

  const accept = async (): Promise<boolean> => {
    if (token === null || preview.value === null || isAccepting.value) return false
    isAccepting.value = true
    try {
      const res = await coachingInvitationAPI.accept(token, preview.value.consent_version)
      if (!res.result) {
        ElMessage.error(res.message || '接受邀請失敗')
        return false
      }
      accepted.value = res.data
      clearJoinToken()
      ElMessage.success('已成為學員，教練的課表會出現在訓練頁')
      return true
    } catch (error) {
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') {
        notFound.value = true
        preview.value = null
        clearJoinToken()
      }
      showComposableApiErrorToast(error, '接受邀請失敗')
      // 同意文案已更新（RES_CONFLICT）：重新取得預覽，讓使用者看到並同意最新內容
      if (error instanceof AppError && error.code === 'RES_CONFLICT') await fetchPreview()
      return false
    } finally {
      isAccepting.value = false
    }
  }

  return {
    preview,
    accepted,
    isLoading,
    isAccepting,
    notFound,
    isOwnInvitation,
    loadFailed,
    fetchPreview,
    accept,
  }
}
