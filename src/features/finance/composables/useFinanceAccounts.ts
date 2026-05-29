import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeAccountAPI } from '../api'
import type { AccountItem, CreateAccountData, UpdateAccountData } from '../types'

export interface UseFinanceAccountsOptions {
  fetchListOnMount?: boolean
}

export interface UseFinanceAccountsReturn {
  list: Ref<AccountItem[]>
  isLoading: Ref<boolean>
  fetchData: () => Promise<void>
  createAccount: (data: CreateAccountData) => Promise<boolean>
  updateAccount: (id: number, data: UpdateAccountData) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

export function useFinanceAccounts(options?: UseFinanceAccountsOptions): UseFinanceAccountsReturn {
  const list = ref<AccountItem[]>([])
  const isLoading = ref(false)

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

  const handleDelete = async (id: number) => {
    await confirmAndDelete(
      async () => {
        await financeAccountAPI.delete(id)
      },
      {
        message: '確定要刪除此帳戶嗎？刪除後相關交易記錄將無法再關聯此帳戶。',
        title: '刪除帳戶',
        successMessage: '帳戶已刪除',
        afterSuccess: () => fetchData(),
        onError: (err) => showComposableApiErrorToast(err, '刪除失敗'),
      },
    )
  }

  if (options?.fetchListOnMount !== false) {
    onMounted(() => fetchData())
  }

  return { list, isLoading, fetchData, createAccount, updateAccount, handleDelete }
}
