import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeAccountAPI } from '../api'
import {
  closeAccount as closeLocalAccount,
  createAccount as createLocalAccount,
  listAccounts as listLocalAccounts,
  nameExists as localNameExists,
  reactivateAccount as reactivateLocalAccount,
  updateAccount as updateLocalAccount,
} from '../offline/accountRepository'
import { deleteGoalsLinkedToAccount as deleteLocalGoalsLinkedToAccount } from '../offline/goalRepository'
import { localIdFromClientUuid } from '@/core/offline/localId'
import type { FinanceAccountMirrorRecord } from '../offline/types'
import type {
  AccountItem,
  AccountQueryParams,
  CreateAccountData,
  UpdateAccountData,
} from '../types'
import { filterBookableAccounts, filterLeafAccounts } from '../utils/accountHierarchy'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceAccountsOptions {
  fetchListOnMount?: boolean
}

export interface CreateChildAccountWithTransferData {
  parent: AccountItem
  name: string
  note?: string
  /** 可選；> 0 時於同一原子請求內撥款 */
  allocateAmount?: string
}

export interface UseFinanceAccountsReturn {
  list: Ref<AccountItem[]>
  leafAccounts: ComputedRef<AccountItem[]>
  bookableAccounts: ComputedRef<AccountItem[]>
  isLoading: Ref<boolean>
  fetchData: () => Promise<void>
  createAccount: (data: CreateAccountData) => Promise<boolean>
  createChildAccountWithTransfer: (data: CreateChildAccountWithTransferData) => Promise<boolean>
  updateAccount: (id: number, data: UpdateAccountData) => Promise<boolean>
  closeAccount: (id: number, transferToAccountId?: number) => Promise<boolean>
  reactivateAccount: (id: number) => Promise<boolean>
}

/** Local-Only 帳戶沒有真的 server id，畫面 id 用 clientUuid 雜湊出的穩定負數合成 id 頂替 */
function mirrorToItem(record: FinanceAccountMirrorRecord): AccountItem {
  const id = localIdFromClientUuid(record.clientUuid)
  return {
    id,
    name: record.name,
    account_type: record.accountType,
    account_nature: record.accountNature,
    currency: record.currency,
    initial_balance: record.initialBalance,
    current_balance: record.currentBalance,
    note: record.note,
    credit_card_settings: record.creditCardSettings
      ? {
          id,
          credit_limit: record.creditCardSettings.creditLimit,
          billing_day: record.creditCardSettings.billingDay,
          payment_due_day: record.creditCardSettings.paymentDueDay,
          default_payment_account_id: null,
        }
      : null,
    // v1 Local-Only 不支援帳戶階層，每一筆都是獨立的葉子帳戶
    parent_id: null,
    is_leaf: true,
    is_bookable: !record.isClosed,
    children_balance_sum: 0,
    family_balance: record.currentBalance,
    children: [],
    created_at: '',
    updated_at: '',
  }
}

/** AccountItem.id 是本機合成負數 id 時，反查回 clientUuid */
async function resolveClientUuid(id: number): Promise<string | null> {
  const records = await listLocalAccounts()
  return (
    records.find((record) => localIdFromClientUuid(record.clientUuid) === id)?.clientUuid ?? null
  )
}

export function useFinanceAccounts(options?: UseFinanceAccountsOptions): UseFinanceAccountsReturn {
  const accessMode = useFinanceAccessMode()

  const localList = ref<AccountItem[]>([])
  const isLocalLoading = ref(false)
  const refreshLocal = async (): Promise<void> => {
    isLocalLoading.value = true
    try {
      const records = await listLocalAccounts()
      localList.value = records.map((record) => mirrorToItem(record))
    } finally {
      isLocalLoading.value = false
    }
  }

  const {
    list: onlineList,
    isLoading: onlineLoading,
    fetchData: onlineFetch,
  } = useBaseList<AccountItem, AccountQueryParams>(financeAccountAPI, { page: 1, per_page: 100 })

  const list = computed(() => (accessMode.isLocalOnly.value ? localList.value : onlineList.value))
  const isLoading = computed(() =>
    accessMode.isLocalOnly.value ? isLocalLoading.value : onlineLoading.value,
  )

  const leafAccounts = computed(() => filterLeafAccounts(list.value))
  const bookableAccounts = computed(() => filterBookableAccounts(list.value))

  const fetchData = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocal()
      return
    }
    await onlineFetch()
  }

  const createAccount = async (data: CreateAccountData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      if (await localNameExists(data.name)) {
        ElMessage.error(`已有名稱為「${data.name}」的帳戶`)
        return false
      }
      await createLocalAccount({
        name: data.name,
        accountType: data.account_type,
        accountNature: data.account_nature ?? 'asset',
        currency: data.currency ?? 'TWD',
        initialBalance: Number(data.initial_balance ?? '0'),
        note: data.note ?? null,
        creditCardSettings: data.credit_card_settings
          ? {
              creditLimit:
                data.credit_card_settings.credit_limit != null
                  ? Number(data.credit_card_settings.credit_limit)
                  : null,
              billingDay: data.credit_card_settings.billing_day ?? null,
              paymentDueDay: data.credit_card_settings.payment_due_day ?? null,
            }
          : null,
      })
      await refreshLocal()
      ElMessage.success('帳戶新增成功（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeAccountAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '帳戶新增失敗')
        return false
      }
      ElMessage.success('帳戶新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶新增失敗')
      return false
    }
  }

  const createChildAccountWithTransfer = async (
    data: CreateChildAccountWithTransferData,
  ): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      ElMessage.warning('本機模式尚不支援子帳戶分割，請先於設定頁開啟同步')
      return false
    }
    try {
      const allocateNum = Number(data.allocateAmount ?? '0')
      const hasAllocate = !Number.isNaN(allocateNum) && allocateNum > 0
      const response = await financeAccountAPI.partition(data.parent.id, {
        name: data.name,
        note: data.note,
        allocate_amount: hasAllocate ? data.allocateAmount : undefined,
      })
      if (!response.result) {
        ElMessage.error(response.message || '子帳分割失敗')
        return false
      }
      ElMessage.success(hasAllocate ? '子帳建立並撥款成功' : '子帳建立成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '子帳分割失敗')
      return false
    }
  }

  const updateAccount = async (id: number, data: UpdateAccountData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      await updateLocalAccount(clientUuid, {
        name: data.name,
        note: data.note,
        creditCardSettings:
          data.credit_card_settings === null
            ? null
            : data.credit_card_settings
              ? {
                  creditLimit:
                    data.credit_card_settings.credit_limit != null
                      ? Number(data.credit_card_settings.credit_limit)
                      : null,
                  billingDay: data.credit_card_settings.billing_day ?? null,
                  paymentDueDay: data.credit_card_settings.payment_due_day ?? null,
                }
              : undefined,
      })
      await refreshLocal()
      ElMessage.success('帳戶更新成功（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeAccountAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '帳戶更新失敗')
        return false
      }
      ElMessage.success('帳戶更新成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶更新失敗')
      return false
    }
  }

  const closeAccount = async (id: number, transferToAccountId?: number): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      await closeLocalAccount(clientUuid)
      // 比照後端 CloseFinanceAccountUseCase：關閉帳戶要連動移除掛在該帳戶下的未封存目標
      await deleteLocalGoalsLinkedToAccount(clientUuid)
      await refreshLocal()
      ElMessage.success('帳戶已結束並封存（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeAccountAPI.close(id, {
        transfer_to_account_id: transferToAccountId,
      })
      if (!response.result) {
        ElMessage.error(response.message || '結束封存失敗')
        return false
      }
      ElMessage.success('帳戶已結束並封存')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '結束封存失敗')
      return false
    }
  }

  const reactivateAccount = async (id: number): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      await reactivateLocalAccount(clientUuid)
      await refreshLocal()
      ElMessage.success('帳戶已重新啟用（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeAccountAPI.reactivate(id)
      if (!response.result) {
        ElMessage.error(response.message || '帳戶重新啟用失敗')
        return false
      }
      ElMessage.success('帳戶已重新啟用')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶重新啟用失敗')
      return false
    }
  }

  if (options?.fetchListOnMount === true) {
    onMounted(() => fetchData())
  }

  return {
    list,
    leafAccounts,
    bookableAccounts,
    isLoading,
    fetchData,
    createAccount,
    createChildAccountWithTransfer,
    updateAccount,
    closeAccount,
    reactivateAccount,
  }
}
