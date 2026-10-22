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
  /** 時間軸標記用：選中對象的全部目標，與清單的狀態篩選／分頁脫鉤 */
  markerGoals: Ref<LifeGoal[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  isSaving: Ref<boolean>
  queryParams: LifeGoalQueryParams
  fetchGoals: () => Promise<void>
  fetchMarkerGoals: (personId: number | null) => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createGoal: (data: CreateLifeGoalData) => Promise<boolean>
  updateGoal: (id: number, data: UpdateLifeGoalData) => Promise<boolean>
  updateGoalQuantity: (goal: LifeGoal, nextQuantity: number) => Promise<void>
  handleDelete: (goal: LifeGoal) => Promise<void>
}

const MARKER_PAGE_SIZE = 100
const MARKER_MAX_PAGES = 10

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
    loadError,
  } = useBaseList<LifeGoal, LifeGoalQueryParams>(lifeGoalAPI, {
    page: 1,
    per_page: 50,
  })

  const isSaving = ref(false)

  const markerGoals = ref<LifeGoal[]>([])
  let markerPersonId: number | null = null
  let markerRequestSeq = 0

  /** 取回指定對象全部目標（不帶狀態篩選、逐頁取完，上限 MARKER_MAX_PAGES 頁），供時間軸標記使用。 */
  const fetchMarkerGoals = async (personId: number | null): Promise<void> => {
    markerPersonId = personId
    const seq = ++markerRequestSeq
    if (personId === null) {
      markerGoals.value = []
      return
    }
    try {
      const collected: LifeGoal[] = []
      for (let page = 1; page <= MARKER_MAX_PAGES; page++) {
        const res = await lifeGoalAPI.list({
          person_id: personId,
          page,
          per_page: MARKER_PAGE_SIZE,
        })
        if (!res.result || !res.data) break
        collected.push(...res.data.items)
        if (page >= res.data.total_pages) break
      }
      // 對象切換期間回來的舊回應直接丟棄
      if (seq === markerRequestSeq) markerGoals.value = collected
    } catch (error) {
      showComposableApiErrorToast(error, '載入時間軸目標失敗')
    }
  }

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
      await Promise.all([fetchGoals(), fetchMarkerGoals(markerPersonId)])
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
      await Promise.all([fetchGoals(), fetchMarkerGoals(markerPersonId)])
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
    await fetchMarkerGoals(markerPersonId)
  }

  onMounted(() => {
    void fetchGoals()
  })

  return {
    goals,
    markerGoals,
    total,
    isLoading,
    loadError,
    isSaving,
    queryParams,
    fetchGoals,
    fetchMarkerGoals,
    handleSearch,
    changePage,
    createGoal,
    updateGoal,
    updateGoalQuantity,
    handleDelete,
  }
}
