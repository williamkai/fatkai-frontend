import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeGoalAPI } from '../api'
import type { CreateGoalData, GoalItem, GoalQueryParams, UpdateGoalData } from '../types'

export interface UseFinanceGoalsOptions {
  fetchListOnMount?: boolean
}

export interface UseFinanceGoalsReturn {
  list: Ref<GoalItem[]>
  goalsForBinding: Ref<GoalItem[]>
  isLoading: Ref<boolean>
  queryParams: GoalQueryParams
  fetchData: () => Promise<void>
  fetchGoalsForBinding: () => Promise<void>
  createGoal: (data: CreateGoalData) => Promise<boolean>
  updateGoal: (id: number, data: UpdateGoalData) => Promise<boolean>
  archiveGoal: (id: number) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

export function useFinanceGoals(options?: UseFinanceGoalsOptions): UseFinanceGoalsReturn {
  const { list, isLoading, queryParams, fetchData } = useBaseList<GoalItem, GoalQueryParams>(
    financeGoalAPI,
    { status: 'active', page: 1, per_page: 100 },
  )

  const goalsForBinding = ref<GoalItem[]>([])
  let bindingFetchGen = 0

  /** 綁定帳戶用：不帶 status，取得全部目標以計算占用 */
  const fetchGoalsForBinding = async (): Promise<void> => {
    const gen = ++bindingFetchGen
    try {
      const res = await financeGoalAPI.list()
      if (gen !== bindingFetchGen) return
      if (res.result) goalsForBinding.value = res.data.items
    } catch (error: unknown) {
      if (gen !== bindingFetchGen) return
      showComposableApiErrorToast(error, '目標綁定資料載入失敗')
    }
  }

  const createGoal = async (data: CreateGoalData): Promise<boolean> => {
    try {
      const response = await financeGoalAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '目標新增失敗')
        return false
      }
      ElMessage.success('目標新增成功')
      await fetchData()
      await fetchGoalsForBinding()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標新增失敗')
      return false
    }
  }

  const updateGoal = async (id: number, data: UpdateGoalData): Promise<boolean> => {
    try {
      const response = await financeGoalAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '目標更新失敗')
        return false
      }
      ElMessage.success('目標更新成功')
      await fetchData()
      await fetchGoalsForBinding()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標更新失敗')
      return false
    }
  }

  const archiveGoal = async (id: number): Promise<boolean> => {
    try {
      const response = await financeGoalAPI.update(id, { status: 'archived' })
      if (!response.result) {
        ElMessage.error(response.message || '封存目標失敗')
        return false
      }
      ElMessage.success('目標已結束並封存')
      await fetchData()
      await fetchGoalsForBinding()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '封存目標失敗')
      return false
    }
  }

  // 不用 useBaseList 的 handleDelete：刪除成功後除了重新整理列表，還需同步刷新
  // fetchGoalsForBinding()（供其他表單的「綁定帳戶」下拉選單使用），因此改用 confirmAndDelete 自行組裝。
  const handleDelete = async (id: number): Promise<void> => {
    await confirmAndDelete(
      async () => {
        const response = await financeGoalAPI.delete(id)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        return true
      },
      {
        message: '確定要刪除此儲蓄目標嗎？',
        title: '刪除目標',
        successMessage: '目標已刪除',
        afterSuccess: async () => {
          await fetchData()
          await fetchGoalsForBinding()
        },
        onError: (err) => showComposableApiErrorToast(err, '刪除失敗'),
      },
    )
  }

  if (options?.fetchListOnMount === true) {
    onMounted(() => {
      void fetchData()
      void fetchGoalsForBinding()
    })
  }

  return {
    list,
    goalsForBinding,
    isLoading,
    queryParams,
    fetchData,
    fetchGoalsForBinding,
    createGoal,
    updateGoal,
    archiveGoal,
    handleDelete,
  }
}
