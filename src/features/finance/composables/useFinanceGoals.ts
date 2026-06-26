import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeGoalAPI } from '../api'
import type { CreateGoalData, GoalItem, GoalQueryParams, UpdateGoalData } from '../types'

export interface UseFinanceGoalsOptions {
  fetchListOnMount?: boolean
}

export interface UseFinanceGoalsReturn {
  list: Ref<GoalItem[]>
  isLoading: Ref<boolean>
  queryParams: GoalQueryParams
  fetchData: () => Promise<void>
  createGoal: (data: CreateGoalData) => Promise<boolean>
  updateGoal: (id: number, data: UpdateGoalData) => Promise<boolean>
  updateGoalProgress: (id: number, currentAmount: number) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

export function useFinanceGoals(options?: UseFinanceGoalsOptions): UseFinanceGoalsReturn {
  const list = ref<GoalItem[]>([])
  const isLoading = ref(false)
  const queryParams = reactive<GoalQueryParams>({ status: 'active' })

  const fetchData = async () => {
    isLoading.value = true
    try {
      const res = await financeGoalAPI.list(queryParams)
      if (res.result) list.value = res.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標載入失敗')
    } finally {
      isLoading.value = false
    }
  }

  const createGoal = async (data: CreateGoalData): Promise<boolean> => {
    try {
      await financeGoalAPI.create(data)
      ElMessage.success('目標新增成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標新增失敗')
      return false
    }
  }

  const updateGoal = async (id: number, data: UpdateGoalData): Promise<boolean> => {
    try {
      await financeGoalAPI.update(id, data)
      ElMessage.success('目標更新成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標更新失敗')
      return false
    }
  }

  const updateGoalProgress = async (id: number, currentAmount: number): Promise<boolean> => {
    try {
      await financeGoalAPI.updateProgress(id, currentAmount)
      ElMessage.success('進度已更新')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '進度更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number) => {
    await confirmAndDelete(
      async () => {
        await financeGoalAPI.delete(id)
      },
      {
        message: '確定要刪除此儲蓄目標嗎？',
        title: '刪除目標',
        successMessage: '目標已刪除',
        afterSuccess: () => fetchData(),
        onError: (err) => showComposableApiErrorToast(err, '刪除失敗'),
      },
    )
  }

  if (options?.fetchListOnMount === true) {
    onMounted(() => fetchData())
  }

  return {
    list,
    isLoading,
    queryParams,
    fetchData,
    createGoal,
    updateGoal,
    updateGoalProgress,
    handleDelete,
  }
}
