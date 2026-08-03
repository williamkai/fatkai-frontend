import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeDashboardAPI } from '../api'
import { listAccounts as listLocalAccounts } from '../offline/accountRepository'
import { listBudgets as listLocalBudgets } from '../offline/budgetRepository'
import { listGoals as listLocalGoals } from '../offline/goalRepository'
import { localIdFromClientUuid } from '@/core/offline/localId'
import { listTransactions as listLocalTransactions } from '../offline/transactionRepository'
import type { FinanceDashboard } from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'
import { mirrorToSummary } from './useFinanceBudgets'
import { mirrorToItem as mirrorToGoalItem } from './useFinanceGoals'

export interface UseFinanceDashboardReturn {
  dashboard: Ref<FinanceDashboard | null>
  isLoading: Ref<boolean>
  fetchDashboard: () => Promise<void>
}

/** Local-Only 儀表板：帳戶／交易／預算／目標都在本機，比照後端 list_active_summaries／list_active_goals。 */
async function buildLocalDashboard(): Promise<FinanceDashboard> {
  const accounts = await listLocalAccounts()
  const transactions = await listLocalTransactions()
  const budgets = await listLocalBudgets()
  const goals = await listLocalGoals()

  const activeBudgets = await Promise.all(
    budgets.filter((b) => b.isActive).map((b) => mirrorToSummary(b, transactions)),
  )
  const activeGoals = (await Promise.all(goals.map((g) => mirrorToGoalItem(g))))
    .filter((g): g is NonNullable<typeof g> => g !== null)
    .filter((g) => g.status === 'active' || g.status === 'completed')

  const netWorth = accounts.reduce((sum, account) => {
    const signed =
      account.accountNature === 'asset' ? account.currentBalance : -account.currentBalance
    return sum + signed
  }, 0)

  const now = new Date()
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const thisMonthTx = transactions.filter((tx) => tx.transactionAt.startsWith(monthPrefix))
  const monthlyIncome = thisMonthTx
    .filter((tx) => tx.transactionType === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0)
  const monthlyExpense = thisMonthTx
    .filter((tx) => tx.transactionType === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0)

  const recentTransactions = [...transactions]
    .sort((a, b) => b.transactionAt.localeCompare(a.transactionAt))
    .slice(0, 5)
    .map((tx) => {
      const account = accounts.find((a) => a.clientUuid === tx.accountClientUuid)
      return {
        id: localIdFromClientUuid(tx.clientUuid),
        client_uuid: tx.clientUuid,
        account_id: account ? localIdFromClientUuid(account.clientUuid) : 0,
        account: account
          ? {
              id: localIdFromClientUuid(account.clientUuid),
              name: account.name,
              account_type: account.accountType,
              currency: account.currency,
            }
          : { id: 0, name: '', account_type: 'cash' as const, currency: 'TWD' },
        category_id: null,
        category: null,
        transaction_type: tx.transactionType,
        amount: tx.amount,
        transaction_at: tx.transactionAt,
        merchant: tx.merchant,
        description: tx.description,
        note: tx.note,
        transfer_account_id: null,
        transfer_account: null,
        created_at: '',
        updated_at: '',
      }
    })

  return {
    net_worth: netWorth,
    monthly_income: monthlyIncome,
    monthly_expense: monthlyExpense,
    monthly_balance: monthlyIncome - monthlyExpense,
    accounts: accounts.map((account) => ({
      id: localIdFromClientUuid(account.clientUuid),
      client_uuid: account.clientUuid,
      name: account.name,
      account_type: account.accountType,
      account_nature: account.accountNature,
      currency: account.currency,
      initial_balance: account.initialBalance,
      current_balance: account.currentBalance,
      note: account.note,
      credit_card_settings: null,
      parent_id: null,
      is_leaf: true,
      is_bookable: !account.isClosed,
      children_balance_sum: 0,
      family_balance: account.currentBalance,
      children: [],
      created_at: '',
      updated_at: '',
    })),
    recent_transactions: recentTransactions,
    active_budgets: activeBudgets,
    active_goals: activeGoals,
  }
}

export function useFinanceDashboard(): UseFinanceDashboardReturn {
  const accessMode = useFinanceAccessMode()
  const dashboard = ref<FinanceDashboard | null>(null)
  const isLoading = ref(false)
  let fetchGen = 0

  const fetchDashboard = async (): Promise<void> => {
    const gen = ++fetchGen
    isLoading.value = true
    try {
      if (accessMode.isLocalOnly.value) {
        const local = await buildLocalDashboard()
        if (gen !== fetchGen) return
        dashboard.value = local
        return
      }
      const res = await financeDashboardAPI.get()
      if (gen !== fetchGen) return
      if (res.result) dashboard.value = res.data
    } catch (error: unknown) {
      if (gen !== fetchGen) return
      showComposableApiErrorToast(error, '儀表板載入失敗')
    } finally {
      if (gen === fetchGen) isLoading.value = false
    }
  }

  onMounted(() => fetchDashboard())

  return { dashboard, isLoading, fetchDashboard }
}
