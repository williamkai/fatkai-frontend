import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'

import { offlineDb } from '@/offline/storage/db'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeGoalAPI } from '../api'
import {
  getByClientUuid as getLocalAccount,
  getByLocalId as getLocalAccountByLocalId,
} from '../offline/accountRepository'
import {
  archiveGoal as archiveLocalGoal,
  assertBindable,
  createGoalExclusively,
  deleteGoal as deleteLocalGoal,
  deriveDisplay,
  getByClientUuid as getLocalGoal,
  getByLocalId as getLocalGoalByLocalId,
  removeRecord as removeLocalGoal,
  updateGoalExclusively,
  mirrorTable as goalMirrorTable,
  upsertFromServer,
} from '../offline/goalRepository'
import { computeGoalProgressPercentage } from '../offline/linkedGoalSync'
import { toGoalMirrorRecord } from '../offline/pullSync'
import { writeMirrorAfterRemoteSuccess } from '@/offline/mirror/mirrorWriteFeedback'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import { localIdFromClientUuid } from '@/offline/storage/localId'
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
  loadError: Ref<boolean>
  queryParams: GoalQueryParams
  fetchData: () => Promise<void>
  fetchGoalsForBinding: () => Promise<void>
  createGoal: (data: CreateGoalData) => Promise<boolean>
  updateGoal: (id: number, data: UpdateGoalData) => Promise<boolean>
  archiveGoal: (id: number) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

async function resolveAccountClientUuid(accountId: number): Promise<string | null> {
  return (await getLocalAccountByLocalId(accountId))?.clientUuid ?? null
}

/** 已同步但仍讀本機鏡像時，表單給的 linked_account_id 是帳戶合成 id，打 API 前要換回真正的
 *  伺服器 id；還沒推送過（serverId 為 null）就回傳 null，呼叫端要擋下不能打 API。 */
async function resolveAccountServerId(accountId: number): Promise<number | null> {
  const clientUuid = await resolveAccountClientUuid(accountId)
  if (!clientUuid) return null
  const account = await getLocalAccount(clientUuid)
  return account?.serverId ?? null
}

/** GoalItem.id 是本機合成負數 id（見 mirrorToItem）時，反查回本地鏡像那筆完整記錄 */
async function resolveGoalRecord(id: number): Promise<FinanceGoalMirrorRecord | null> {
  return (await getLocalGoalByLocalId(id)) ?? null
}

async function resolveClientUuid(id: number): Promise<string | null> {
  return (await resolveGoalRecord(id))?.clientUuid ?? null
}

/** export 供 useFinanceDashboard.ts 重用——涉及 deriveDisplay 的狀態機推導，不是單純欄位轉換 */
export async function mirrorToItem(record: FinanceGoalMirrorRecord): Promise<GoalItem | null> {
  const account = await getLocalAccount(record.linkedAccountClientUuid)
  if (!account) return null
  const derived = deriveDisplay(record, account)
  const accountId = localIdFromClientUuid(account.clientUuid)
  return {
    id: localIdFromClientUuid(record.clientUuid),
    client_uuid: record.clientUuid,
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

export function useFinanceGoals(options?: UseFinanceGoalsOptions): UseFinanceGoalsReturn {
  const accessMode = useFinanceAccessMode()

  const localQueryParams = reactive<GoalQueryParams>({ status: 'active', page: 1, per_page: 100 })

  // 本地優先讀取：shouldReadLocalMirror 為 true 時（Local-Only 或已同步 + 本地鏡像偏好開啟）訂閱
  // 本地鏡像，畫面永遠反映最新狀態，見 useFinanceAccounts.ts／useFinanceBudgets.ts 的同一套設計。
  // current_amount／status 由連結帳戶餘額推導，所以訂閱時用同一個 liveQuery 一併查詢
  // goal／account 兩張表，帳戶餘額異動也會重新觸發重新推導。
  const mirrorAll = ref<GoalItem[]>([])
  const isMirrorReady = ref(false)
  const mirrorGuard = useAsyncGuard()

  useLocalMirrorLiveQuery({
    enabled: accessMode.shouldReadLocalMirror,
    query: async () => {
      const goals = await offlineDb.financeGoalMirror.toArray()
      await offlineDb.financeAccountMirror.toArray()
      // 已同步過的目標刪除時只標記 pending_delete（見 goalRepository.ts::deleteGoal），真正的
      // 刪除要等推送成功才發生；畫面清單要排除掉，不然「刪除」看起來成功了但目標還在。
      return goals.filter((g) => g.syncStatus !== 'pending_delete')
    },
    next: (goals) => {
      void mirrorGuard
        .run(async () => {
          const mapped = await Promise.all(goals.map((g) => mirrorToItem(g)))
          return mapped.filter((item): item is GoalItem => item !== null)
        })
        .then((result) => {
          if (!result.ok) return
          mirrorAll.value = result.value
          isMirrorReady.value = true
        })
    },
    errorMessage: '[finance] 讀取目標本地鏡像失敗',
    // 頁面開著時切回線上：原本掛載即拉列表的頁面補抓線上資料
    onDisabled: () => {
      if (options?.fetchListOnMount !== true) return
      void fetchData()
      void fetchGoalsForBinding()
    },
  })

  const mirrorList = computed(() =>
    localQueryParams.status
      ? mirrorAll.value.filter((g) => g.status === localQueryParams.status)
      : mirrorAll.value,
  )

  const {
    list: onlineList,
    isLoading: onlineLoading,
    loadError: onlineLoadError,
    queryParams: onlineQueryParams,
    fetchData: onlineFetch,
  } = useBaseList<GoalItem, GoalQueryParams>(
    { ...financeGoalAPI, list: financeGoalAPI.listAll },
    { status: 'active', page: 1, per_page: 100 },
  )

  const onlineGoalsForBinding = ref<GoalItem[]>([])
  const bindingGuard = useAsyncGuard()

  /** 綁定帳戶用：不帶 status，取得全部目標以計算占用 */
  const fetchOnlineGoalsForBinding = async (): Promise<void> => {
    try {
      const result = await bindingGuard.run(() => financeGoalAPI.listAll())
      if (!result.ok) return
      if (result.value.result) onlineGoalsForBinding.value = result.value.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '目標綁定資料載入失敗')
    }
  }

  const list = computed(() =>
    accessMode.shouldReadLocalMirror.value ? mirrorList.value : onlineList.value,
  )
  // 本地鏡像讀取不打 API，無載入失敗狀態
  const loadError = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoadError.value,
  )
  const isLoading = computed(() =>
    accessMode.shouldReadLocalMirror.value ? !isMirrorReady.value : onlineLoading.value,
  )
  const goalsForBinding = computed(() =>
    accessMode.shouldReadLocalMirror.value ? mirrorAll.value : onlineGoalsForBinding.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => accessMode.shouldReadLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )

  const fetchData = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉
    await onlineFetch()
  }

  const fetchGoalsForBinding = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return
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
        // 唯一性檢查與寫入在同一個 Dexie transaction 內（跨分頁也不會各自通過檢查後一起寫入，M-022）
        await createGoalExclusively({
          name: data.name,
          targetAmount: Number(data.target_amount),
          linkedAccountClientUuid: accountClientUuid,
          targetDate: data.target_date ?? null,
          note: data.note ?? null,
        })
        ElMessage.success('目標新增成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '目標新增失敗')
        return false
      }
    }

    let payload = data
    if (accessMode.shouldReadLocalMirror.value) {
      const serverAccountId = await resolveAccountServerId(data.linked_account_id)
      if (serverAccountId == null) {
        ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
        return false
      }
      payload = { ...data, linked_account_id: serverAccountId }
    }

    try {
      const response = await financeGoalAPI.create(payload)
      if (!response.result) {
        ElMessage.error(response.message || '目標新增失敗')
        return false
      }
      ElMessage.success('目標新增成功')
      if (accessMode.shouldReadLocalMirror.value && response.data) {
        const record = await toGoalMirrorRecord(response.data)
        if (record) await writeMirrorAfterRemoteSuccess(() => upsertFromServer(record))
      } else {
        await fetchData()
      }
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
        }

        await updateGoalExclusively(clientUuid, {
          name: data.name,
          targetAmount: data.target_amount !== undefined ? Number(data.target_amount) : undefined,
          linkedAccountClientUuid:
            data.linked_account_id !== undefined ? linkedAccountClientUuid : undefined,
          targetDate: data.target_date !== undefined ? data.target_date : undefined,
          note: data.note !== undefined ? data.note : undefined,
          status: data.status,
        })
        ElMessage.success('目標更新成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '目標更新失敗')
        return false
      }
    }

    // 已同步但仍讀本機鏡像（PWA standalone 等）時，list 給的是合成 id，打 API 前要換回真正的伺服器 id；
    // 純線上（不讀本機鏡像）時 id 本來就是真正的伺服器 id，不用換。linked_account_id 若有傳也要換。
    let serverId = id
    let payload = data
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveGoalRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該目標或尚未完成同步，請稍後再試')
        return false
      }
      serverId = record.serverId
      if (data.linked_account_id !== undefined) {
        const serverAccountId = await resolveAccountServerId(data.linked_account_id)
        if (serverAccountId == null) {
          ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
          return false
        }
        payload = { ...data, linked_account_id: serverAccountId }
      }
    }

    // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態（M-013、M-014）
    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(goalMirrorTable, await resolveClientUuid(id))
      : null
    try {
      const response = await financeGoalAPI.update(serverId, payload)
      if (!response.result) {
        ElMessage.error(response.message || '目標更新失敗')
        return false
      }
      ElMessage.success('目標更新成功')
      if (accessMode.shouldReadLocalMirror.value && response.data) {
        const record = await toGoalMirrorRecord(response.data)
        if (record) {
          await writeMirrorAfterRemoteSuccess(() =>
            applyOnlineResponse(goalMirrorTable, mutation, record),
          )
        }
      } else {
        await fetchData()
      }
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
      ElMessage.success('目標已結束並封存（本機儲存，未同步）')
      return true
    }

    let serverId = id
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveGoalRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該目標或尚未完成同步，請稍後再試')
        return false
      }
      serverId = record.serverId
    }

    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(goalMirrorTable, await resolveClientUuid(id))
      : null
    try {
      const response = await financeGoalAPI.update(serverId, { status: 'archived' })
      if (!response.result) {
        ElMessage.error(response.message || '封存目標失敗')
        return false
      }
      ElMessage.success('目標已結束並封存')
      if (accessMode.shouldReadLocalMirror.value && response.data) {
        const record = await toGoalMirrorRecord(response.data)
        if (record) {
          await writeMirrorAfterRemoteSuccess(() =>
            applyOnlineResponse(goalMirrorTable, mutation, record),
          )
        }
      } else {
        await fetchData()
      }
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
        },
      )
      return
    }

    let serverId = id
    let clientUuidForRemoval: string | null = null
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveGoalRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該目標或尚未完成同步，請稍後再試')
        return
      }
      serverId = record.serverId
      clientUuidForRemoval = record.clientUuid
    }

    await confirmAndDelete(
      async () => {
        const response = await financeGoalAPI.delete(serverId)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        if (clientUuidForRemoval) {
          await writeMirrorAfterRemoteSuccess(() => removeLocalGoal(clientUuidForRemoval))
        }
        await fetchData()
        await fetchGoalsForBinding()
        return true
      },
      {
        message: '確定要刪除此儲蓄目標嗎？',
        title: '刪除目標',
        successMessage: '目標已刪除',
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
    loadError,
    queryParams,
    fetchData,
    fetchGoalsForBinding,
    createGoal,
    updateGoal,
    archiveGoal,
    handleDelete,
  }
}
