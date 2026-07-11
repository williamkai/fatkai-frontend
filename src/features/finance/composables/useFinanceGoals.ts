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
  const list = ref<GoalItem[]>([])
  const goalsForBinding = ref<GoalItem[]>([])
  const isLoading = ref(false)
  const queryParams = reactive<GoalQueryParams>({ status: 'active' })

  let fetchGen = 0

  const fetchData = async () => {
    const gen = ++fetchGen
    isLoading.value = true
    try {
      const res = await financeGoalAPI.list(queryParams)
      if (gen !== fetchGen) return
      if (res.result) list.value = res.data.items
    } catch (error: unknown) {
      if (gen !== fetchGen) return
      showComposableApiErrorToast(error, '目標載入失敗')
    } finally {
      if (gen === fetchGen) isLoading.value = false
    }
  }

  /** 綁定帳戶用：不帶 status，取得全部目標以計算占用 */
  const fetchGoalsForBinding = async (): Promise<void> => {
    try {
      const res = await financeGoalAPI.list()
      if (res.result) goalsForBinding.value = res.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標綁定資料載入失敗')
    }
  }

  const createGoal = async (data: CreateGoalData): Promise<boolean> => {
    try {
      await financeGoalAPI.create(data)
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
      await financeGoalAPI.update(id, data)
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
      await financeGoalAPI.update(id, { status: 'archived' })
      ElMessage.success('目標已結束並封存')
      await fetchData()
      await fetchGoalsForBinding()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '封存目標失敗')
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
