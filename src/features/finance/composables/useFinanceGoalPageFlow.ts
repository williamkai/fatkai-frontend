import { roundProgressPercent } from '../utils/progressPercent'
import type { ComputedRef, Ref } from 'vue'

import type { AccountItem, CreateGoalData, GoalItem, GoalStatus, UpdateGoalData } from '../types'
import { showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { useFinanceAccounts } from './useFinanceAccounts'
import { useFinanceGoals } from './useFinanceGoals'

export interface GoalStatusFilterOption {
  label: string
  value: GoalStatus | ''
}

export interface UseFinanceGoalPageFlowReturn {
  list: Ref<GoalItem[]>
  goalsForBinding: Ref<GoalItem[]>
  accounts: Ref<AccountItem[]>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  showDialog: Ref<boolean>
  editingItem: Ref<GoalItem | null>
  isSubmitting: Ref<boolean>
  archivingGoalId: Ref<number | null>
  openCreate: () => void
  openEdit: (item: GoalItem) => void
  handleSubmit: (data: CreateGoalData | UpdateGoalData, id?: number) => Promise<void>
  handleDelete: (id: number) => Promise<void>
  handleArchive: (item: GoalItem) => Promise<void>
  statusFilterOptions: GoalStatusFilterOption[]
  selectedStatus: Ref<GoalStatus | ''>
  totalProgress: ComputedRef<number>
}

export function useFinanceGoalPageFlow(): UseFinanceGoalPageFlowReturn {
  const {
    list,
    goalsForBinding,
    isLoading,
    loadError,
    queryParams,
    fetchData,
    createGoal,
    updateGoal,
    handleDelete,
    archiveGoal,
  } = useFinanceGoals({
    fetchListOnMount: true,
  })
  const { list: accounts } = useFinanceAccounts({ fetchListOnMount: true })

  const showDialog = ref(false)
  const editingItem = ref<GoalItem | null>(null)
  const isSubmitting = ref(false)
  const archivingGoalId = ref<number | null>(null)

  const openCreate = (): void => {
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: GoalItem): void => {
    editingItem.value = item
    showDialog.value = true
  }

  const handleSubmit = async (
    data: CreateGoalData | UpdateGoalData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    try {
      let success = false
      if (id !== undefined) {
        success = await updateGoal(id, data as UpdateGoalData)
      } else {
        success = await createGoal(data as CreateGoalData)
      }
      // create／update 已內建 fetchData + fetchGoalsForBinding
      if (success) {
        showDialog.value = false
        editingItem.value = null
      }
    } catch (error) {
      showUnexpectedErrorToast(error, '目標儲存失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  const handleArchive = async (item: GoalItem): Promise<void> => {
    if (archivingGoalId.value !== null) return

    archivingGoalId.value = item.id
    try {
      await archiveGoal(item.id)
    } catch (error) {
      showUnexpectedErrorToast(error, '結束目標失敗')
    } finally {
      archivingGoalId.value = null
    }
  }

  const statusFilterOptions: GoalStatusFilterOption[] = [
    { label: '進行中', value: 'active' },
    { label: '已完成', value: 'completed' },
    { label: '已封存', value: 'archived' },
  ]

  const selectedStatus = ref<GoalStatus | ''>('active')

  watch(selectedStatus, (val) => {
    queryParams.status = val || undefined
    void fetchData()
  })

  const totalProgress = computed(() => {
    if (list.value.length === 0) return 0
    const sum = list.value.reduce((acc, g) => acc + g.progress_percentage, 0)
    return roundProgressPercent(sum / list.value.length)
  })

  return {
    list,
    goalsForBinding,
    accounts,
    isLoading,
    loadError,
    fetchData,
    showDialog,
    editingItem,
    isSubmitting,
    archivingGoalId,
    openCreate,
    openEdit,
    handleSubmit,
    handleDelete,
    handleArchive,
    statusFilterOptions,
    selectedStatus,
    totalProgress,
  }
}
