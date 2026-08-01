import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeGoalAPI } from '../api'
import {
  getByClientUuid as getLocalAccount,
  listAccounts as listLocalAccounts,
} from '../offline/accountRepository'
import {
  archiveGoal as archiveLocalGoal,
  assertBindable,
  assertNoActiveGoalOnAccount,
  createGoal as createLocalGoal,
  deleteGoal as deleteLocalGoal,
  deriveDisplay,
  getByClientUuid as getLocalGoal,
  listGoals as listLocalGoals,
  updateGoal as updateLocalGoal,
} from '../offline/goalRepository'
import { computeGoalProgressPercentage } from '../offline/linkedGoalSync'
import { localIdFromClientUuid } from '@/core/offline/localId'
import type { FinanceGoalMirrorRecord } from '../offline/types'
import type { CreateGoalData, GoalItem, GoalQueryParams, UpdateGoalData } from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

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

async function resolveAccountClientUuid(accountId: number): Promise<string | null> {
  const records = await listLocalAccounts()
  return records.find((r) => localIdFromClientUuid(r.clientUuid) === accountId)?.clientUuid ?? null
}

async function resolveClientUuid(id: number): Promise<string | null> {
  const records = await listLocalGoals()
  return records.find((r) => localIdFromClientUuid(r.clientUuid) === id)?.clientUuid ?? null
}

/** export 供 useFinanceDashboard.ts 重用——涉及 deriveDisplay 的狀態機推導，不是單純欄位轉換 */
export async function mirrorToItem(record: FinanceGoalMirrorRecord): Promise<GoalItem | null> {
  const account = await getLocalAccount(record.linkedAccountClientUuid)
  if (!account) return null
  const derived = deriveDisplay(record, account)
  const accountId = localIdFromClientUuid(account.clientUuid)
  return {
    id: localIdFromClientUuid(record.clientUuid),
    name: record.name,
    target_amount: record.targetAmount,
    current_amount: derived.currentAmount,
    linked_account_id: accountId,
    linked_account: {
      id: accountId,
      name: account.name,
      account_type: account.accountType,
      currency: account.currency,
    },
    target_date: record.targetDate,
    status: derived.status,
    note: record.note,
    progress_percentage: computeGoalProgressPercentage(derived.currentAmount, record.targetAmount),
    created_at: '',
    updated_at: '',
  }
}

async function listLocalGoalItems(): Promise<GoalItem[]> {
  const records = await listLocalGoals()
  const mapped = await Promise.all(records.map((r) => mirrorToItem(r)))
  return mapped.filter((item): item is GoalItem => item !== null)
}

export function useFinanceGoals(options?: UseFinanceGoalsOptions): UseFinanceGoalsReturn {
  const accessMode = useFinanceAccessMode()

  const localQueryParams = reactive<GoalQueryParams>({ status: 'active', page: 1, per_page: 100 })
  const localList = ref<GoalItem[]>([])
  const isLocalLoading = ref(false)
  const refreshLocal = async (): Promise<void> => {
    isLocalLoading.value = true
    try {
      const items = await listLocalGoalItems()
      localList.value = localQueryParams.status
        ? items.filter((g) => g.status === localQueryParams.status)
        : items
    } finally {
      isLocalLoading.value = false
    }
  }

  const localGoalsForBinding = ref<GoalItem[]>([])
  const refreshLocalGoalsForBinding = async (): Promise<void> => {
    localGoalsForBinding.value = await listLocalGoalItems()
  }

  const {
    list: onlineList,
    isLoading: onlineLoading,
    queryParams: onlineQueryParams,
    fetchData: onlineFetch,
  } = useBaseList<GoalItem, GoalQueryParams>(financeGoalAPI, {
    status: 'active',
    page: 1,
    per_page: 100,
  })

  const onlineGoalsForBinding = ref<GoalItem[]>([])
  let bindingFetchGen = 0

  /** 綁定帳戶用：不帶 status，取得全部目標以計算占用 */
  const fetchOnlineGoalsForBinding = async (): Promise<void> => {
    const gen = ++bindingFetchGen
    try {
      const res = await financeGoalAPI.list()
      if (gen !== bindingFetchGen) return
      if (res.result) onlineGoalsForBinding.value = res.data.items
    } catch (error: unknown) {
      if (gen !== bindingFetchGen) return
      showComposableApiErrorToast(error, '目標綁定資料載入失敗')
    }
  }

  const list = computed(() => (accessMode.isLocalOnly.value ? localList.value : onlineList.value))
  const isLoading = computed(() =>
    accessMode.isLocalOnly.value ? isLocalLoading.value : onlineLoading.value,
  )
  const goalsForBinding = computed(() =>
    accessMode.isLocalOnly.value ? localGoalsForBinding.value : onlineGoalsForBinding.value,
  )
  const queryParams = accessMode.isLocalOnly.value ? localQueryParams : onlineQueryParams

  const fetchData = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocal()
      return
    }
    await onlineFetch()
  }

  const fetchGoalsForBinding = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocalGoalsForBinding()
      return
    }
    await fetchOnlineGoalsForBinding()
  }

  const createGoal = async (data: CreateGoalData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      try {
        const accountClientUuid = await resolveAccountClientUuid(data.linked_account_id)
        if (!accountClientUuid) throw new Error('找不到該帳戶')
        const account = await getLocalAccount(accountClientUuid)
        if (!account) throw new Error('找不到該帳戶')
        assertBindable(account)
        await assertNoActiveGoalOnAccount(accountClientUuid)
        await createLocalGoal({
          name: data.name,
          targetAmount: Number(data.target_amount),
          linkedAccountClientUuid: accountClientUuid,
          targetDate: data.target_date ?? null,
          note: data.note ?? null,
        })
        await refreshLocal()
        await refreshLocalGoalsForBinding()
        ElMessage.success('目標新增成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '目標新增失敗')
        return false
      }
    }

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
    if (accessMode.isLocalOnly.value) {
      try {
        const clientUuid = await resolveClientUuid(id)
        if (!clientUuid) throw new Error('找不到該目標')
        const existing = await getLocalGoal(clientUuid)
        if (!existing) throw new Error('找不到該目標')

        let linkedAccountClientUuid = existing.linkedAccountClientUuid
        if (data.linked_account_id !== undefined) {
          const resolved = await resolveAccountClientUuid(data.linked_account_id)
          if (!resolved) throw new Error('找不到該帳戶')
          linkedAccountClientUuid = resolved
        }
        const account = await getLocalAccount(linkedAccountClientUuid)
        if (!account) throw new Error('找不到該帳戶')

        const nextStatus = data.status ?? existing.status
        const unarchiving = existing.status === 'archived' && nextStatus !== 'archived'
        if (data.linked_account_id !== undefined || unarchiving) {
          assertBindable(account)
          await assertNoActiveGoalOnAccount(linkedAccountClientUuid, clientUuid)
        }

        await updateLocalGoal(clientUuid, {
          name: data.name,
          targetAmount: data.target_amount !== undefined ? Number(data.target_amount) : undefined,
          linkedAccountClientUuid:
            data.linked_account_id !== undefined ? linkedAccountClientUuid : undefined,
          targetDate: data.target_date !== undefined ? data.target_date : undefined,
          note: data.note !== undefined ? data.note : undefined,
          status: data.status,
        })
        await refreshLocal()
        await refreshLocalGoalsForBinding()
        ElMessage.success('目標更新成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '目標更新失敗')
        return false
      }
    }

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
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該目標')
        return false
      }
      await archiveLocalGoal(clientUuid)
      await refreshLocal()
      await refreshLocalGoalsForBinding()
      ElMessage.success('目標已結束並封存（本機儲存，未同步）')
      return true
    }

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

  const handleDelete = async (id: number): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) return
      await confirmAndDelete(
        async () => {
          await deleteLocalGoal(clientUuid)
        },
        {
          message: '確定要刪除此儲蓄目標嗎？（本機儲存，未同步）',
          title: '刪除目標',
          successMessage: '目標已刪除',
          afterSuccess: async () => {
            await refreshLocal()
            await refreshLocalGoalsForBinding()
          },
        },
      )
      return
    }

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
