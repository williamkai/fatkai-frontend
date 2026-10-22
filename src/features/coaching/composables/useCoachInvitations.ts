import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { coachingInvitationAPI } from '../api'
import type { Invitation, InvitationQueryParams, InvitationStatus } from '../types'
import { buildJoinLink } from '@/core/utils/joinToken'

export interface UseCoachInvitationsReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isCreating: Ref<boolean>
  list: Ref<Invitation[]>
  total: Ref<number>
  queryParams: InvitationQueryParams
  /** 剛建立的分享連結；token 只出現這一次，關閉後無法再取得 */
  createdLink: Ref<string | null>
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  changeStatus: (status: InvitationStatus | 'all') => void
  createInvitation: () => Promise<boolean>
  copyLink: () => Promise<void>
  dismissLink: () => void
  revokeInvitation: (invitation: Invitation) => Promise<boolean>
}

/** 教練的私人邀請：單次使用、7 天期限、不指定收件人；遺失連結就撤銷後重建。 */
export function useCoachInvitations(): UseCoachInvitationsReturn {
  const { isLoading, loadError, list, total, queryParams, fetchData, changePage, handleSearch } =
    useBaseList<Invitation, InvitationQueryParams>(coachingInvitationAPI, {
      page: 1,
      per_page: 10,
      status: 'accepted',
    })

  const changeStatus = (status: InvitationStatus | 'all'): void => {
    const nextStatus = status === 'all' ? undefined : status
    if (queryParams.status === nextStatus) return
    queryParams.status = nextStatus
    handleSearch()
  }

  const isCreating = ref(false)
  const createdLink = ref<string | null>(null)

  const createInvitation = async (): Promise<boolean> => {
    if (isCreating.value) return false
    isCreating.value = true
    try {
      const res = await coachingInvitationAPI.create()
      if (!res.result) {
        ElMessage.error(res.message || '建立邀請失敗')
        return false
      }
      createdLink.value = buildJoinLink(window.location.origin, res.data.token)
      await fetchData()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '建立邀請失敗')
      return false
    } finally {
      isCreating.value = false
    }
  }

  const copyLink = async (): Promise<void> => {
    if (createdLink.value === null) return
    try {
      await navigator.clipboard.writeText(createdLink.value)
      ElMessage.success('連結已複製')
    } catch {
      // 剪貼簿權限被拒或環境不支援：提示使用者手動複製（不是需要上報的錯誤）
      ElMessage.error('複製失敗，請手動複製')
    }
  }

  const dismissLink = (): void => {
    createdLink.value = null
  }

  const revokeInvitation = async (invitation: Invitation): Promise<boolean> => {
    try {
      await ElMessageBox.confirm('撤銷後這個連結會立刻失效，確定要撤銷嗎？', '撤銷邀請', {
        confirmButtonText: '撤銷',
        cancelButtonText: '取消',
        type: 'warning',
        center: true,
      })
    } catch {
      return false
    }
    try {
      const res = await coachingInvitationAPI.revoke(invitation.id)
      if (!res.result) {
        ElMessage.error(res.message || '撤銷失敗')
        return false
      }
      ElMessage.success('已撤銷邀請')
      await fetchData()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '撤銷失敗')
      return false
    }
  }

  onMounted(() => void fetchData())

  return {
    isLoading,
    loadError,
    isCreating,
    list,
    total,
    queryParams,
    createdLink,
    fetchData,
    changePage,
    changeStatus,
    createInvitation,
    copyLink,
    dismissLink,
    revokeInvitation,
  }
}
