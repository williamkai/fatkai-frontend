import type { Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { coachingRelationshipAPI } from '../api'
import type { RelationshipQueryParams, RelationshipRole, RelationshipSummary } from '../types'

export interface UseCoachingRelationshipsReturn {
  isLoading: Ref<boolean>
  list: Ref<RelationshipSummary[]>
  total: Ref<number>
  queryParams: RelationshipQueryParams
  fetchData: () => Promise<void>
  changePage: (page: number) => void
  setRole: (role: RelationshipRole) => void
  endRelationship: (item: RelationshipSummary) => Promise<boolean>
}

/** 我的教練／我的學員（有效關係）；解除任一方皆可，解除後教練無法再讀資料，重新綁定需新邀請。 */
export function useCoachingRelationships(): UseCoachingRelationshipsReturn {
  const { isLoading, list, total, queryParams, fetchData, changePage } = useBaseList<
    RelationshipSummary,
    RelationshipQueryParams
  >(coachingRelationshipAPI, { as: 'trainee', state: 'active', page: 1, per_page: 20 })

  const setRole = (role: RelationshipRole): void => {
    queryParams.as = role
    queryParams.page = 1
    void fetchData()
  }

  const endRelationship = (item: RelationshipSummary): Promise<boolean> => {
    const name = item.counterpart.nickname || '對方'
    const message =
      item.my_role === 'trainee'
        ? `解除後 ${name} 將無法再讀取你的訓練紀錄，也不能再匯入其課表；重新綁定需要新的邀請。確定要解除嗎？`
        : `解除後你將無法再讀取 ${name} 的訓練紀錄，也不能再為其安排課表；重新綁定需要新的邀請。確定要解除嗎？`
    return confirmAndDelete(
      async () => {
        await coachingRelationshipAPI.end(item.id)
      },
      {
        title: '解除指導關係',
        message,
        successMessage: '已解除指導關係',
        errorFallback: '解除失敗',
        messageBoxOptions: { confirmButtonText: '解除' },
        afterSuccess: fetchData,
      },
    )
  }

  onMounted(() => void fetchData())

  return { isLoading, list, total, queryParams, fetchData, changePage, setRole, endRelationship }
}
