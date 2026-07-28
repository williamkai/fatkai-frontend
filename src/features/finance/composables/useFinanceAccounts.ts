import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeAccountAPI } from '../api'
import type {
  AccountItem,
  AccountQueryParams,
  CreateAccountData,
  UpdateAccountData,
} from '../types'
import { filterBookableAccounts, filterLeafAccounts } from '../utils/accountHierarchy'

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

export function useFinanceAccounts(options?: UseFinanceAccountsOptions): UseFinanceAccountsReturn {
  const { list, isLoading, fetchData } = useBaseList<AccountItem, AccountQueryParams>(
    financeAccountAPI,
    { page: 1, per_page: 100 },
  )

  const leafAccounts = computed(() => filterLeafAccounts(list.value))
  const bookableAccounts = computed(() => filterBookableAccounts(list.value))

  // create／update／partition 由 View 呼叫後自行 fetchData，composable 不內建 refresh
  const createAccount = async (data: CreateAccountData): Promise<boolean> => {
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
