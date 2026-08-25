import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { lifeGoalAPI } from '../api'
import type {
  CreateLifeGoalData,
  LifeGoal,
  LifeGoalQueryParams,
  UpdateLifeGoalData,
} from '../types'

export interface UseLifeGoalsReturn {
  goals: Ref<LifeGoal[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  isSaving: Ref<boolean>
  queryParams: LifeGoalQueryParams
  fetchGoals: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createGoal: (data: CreateLifeGoalData) => Promise<boolean>
  updateGoal: (id: number, data: UpdateLifeGoalData) => Promise<boolean>
  updateGoalQuantity: (goal: LifeGoal, nextQuantity: number) => Promise<void>
  handleDelete: (goal: LifeGoal) => Promise<void>
}

export function useLifeGoals(): UseLifeGoalsReturn {
  const {
    list: goals,
    total,
    queryParams,
    fetchData: fetchGoals,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
    isLoading,
  } = useBaseList<LifeGoal, LifeGoalQueryParams>(lifeGoalAPI, {
    page: 1,
    per_page: 50,
  })

  const isSaving = ref(false)

  const createGoal = async (data: CreateLifeGoalData): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await lifeGoalAPI.create(data)
      if (!res.result) {
        ElMessage.error(res.message || '新增失敗')
        return false
      }
      ElMessage.success('目標新增成功')
      await fetchGoals()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '新增失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const updateGoal = async (id: number, data: UpdateLifeGoalData): Promise<boolean> => {
    if (isSaving.value) return false
    isSaving.value = true
    try {
      const res = await lifeGoalAPI.update(id, data)
      if (!res.result) {
        ElMessage.error(res.message || '更新失敗')
        return false
      }
      ElMessage.success('變更已儲存')
      await fetchGoals()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  /** 正在快速加減量的目標 id 集合：同一張卡片連續點擊時擋下重疊請求，避免較舊的失敗回滾蓋掉較新的成功結果。 */
  const pendingQuantityGoalIds = new Set<number>()

  /** 卡片上快速加減量：樂觀更新畫面，失敗時還原，不用跳「變更已儲存」干擾連續點擊。 */
  const updateGoalQuantity = async (goal: LifeGoal, nextQuantity: number): Promise<void> => {
    if (pendingQuantityGoalIds.has(goal.id)) return
    pendingQuantityGoalIds.add(goal.id)

    const clamped = Math.max(nextQuantity, 0)
    const previous = goal.current_quantity
    goal.current_quantity = clamped
    try {
      const res = await lifeGoalAPI.update(goal.id, { current_quantity: clamped })
      if (!res.result) {
        goal.current_quantity = previous
        ElMessage.error(res.message || '更新進度失敗')
      }
    } catch (error) {
      goal.current_quantity = previous
      showComposableApiErrorToast(error, '更新進度失敗')
    } finally {
      pendingQuantityGoalIds.delete(goal.id)
    }
  }

  const handleDelete = async (goal: LifeGoal): Promise<void> => {
    await baseDelete(goal.id, `確定要刪除「${goal.title}」嗎？`, (err: unknown) => {
      showComposableApiErrorToast(err, '刪除失敗')
    })
  }

  onMounted(() => {
    void fetchGoals()
  })

  return {
    goals,
    total,
    isLoading,
    isSaving,
    queryParams,
    fetchGoals,
    handleSearch,
    changePage,
    createGoal,
    updateGoal,
    updateGoalQuantity,
    handleDelete,
  }
}
