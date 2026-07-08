import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import {
  encodeLocalYmdAndTimeToApiIsoUtc,
  formatDateLocal,
  formatTimeLocal,
} from '@/core/utils/date'
import { financeAccountAPI } from '../api'
import { financeTransactionAPI } from '../api/transactions'
import type { AccountItem, CreateAccountData, UpdateAccountData } from '../types'
import { filterBookableAccounts, filterLeafAccounts } from '../utils/account-hierarchy'

export interface UseFinanceAccountsOptions {
  fetchListOnMount?: boolean
}

export interface CreateChildAccountWithTransferData {
  parent: AccountItem
  name: string
  note?: string
  /** 可選；> 0 時另呼叫 transfer API */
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
}

export function useFinanceAccounts(options?: UseFinanceAccountsOptions): UseFinanceAccountsReturn {
  const list = ref<AccountItem[]>([])
  const isLoading = ref(false)
  const leafAccounts = computed(() => filterLeafAccounts(list.value))
  const bookableAccounts = computed(() => filterBookableAccounts(list.value))

  const fetchData = async () => {
    isLoading.value = true
    try {
      const res = await financeAccountAPI.list()
      if (res.result) list.value = res.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶載入失敗')
    } finally {
      isLoading.value = false
    }
  }

  const createAccount = async (data: CreateAccountData): Promise<boolean> => {
    try {
      await financeAccountAPI.create(data)
      ElMessage.success('帳戶新增成功')
      await fetchData()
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
      const createRes = await financeAccountAPI.create({
        name: data.name,
        account_type: data.parent.account_type,
        account_nature: data.parent.account_nature,
        currency: data.parent.currency,
        initial_balance: '0',
        parent_id: data.parent.id,
        note: data.note,
      })
      if (!createRes.result || !createRes.data) {
        ElMessage.error('子帳建立失敗')
        return false
      }

      const allocateNum = Number(data.allocateAmount ?? '0')
      if (!Number.isNaN(allocateNum) && allocateNum > 0) {
        const transactionAt = encodeLocalYmdAndTimeToApiIsoUtc(formatDateLocal(), formatTimeLocal())
        await financeTransactionAPI.create({
          account_id: data.parent.id,
          transfer_account_id: createRes.data.id,
          transaction_type: 'transfer',
          amount: data.allocateAmount!,
          transaction_at: transactionAt,
        })
      }

      ElMessage.success(allocateNum > 0 ? '子帳建立並撥款成功' : '子帳建立成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '子帳分割失敗')
      return false
    }
  }

  const updateAccount = async (id: number, data: UpdateAccountData): Promise<boolean> => {
    try {
      await financeAccountAPI.update(id, data)
      ElMessage.success('帳戶更新成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶更新失敗')
      return false
    }
  }

  const closeAccount = async (id: number, transferToAccountId?: number): Promise<boolean> => {
    try {
      await financeAccountAPI.close(id, {
        transfer_to_account_id: transferToAccountId,
      })
      ElMessage.success('帳戶已結束並封存')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '結束封存失敗')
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
  }
}
