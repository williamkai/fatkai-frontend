import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeDashboardAPI } from '../api'
import { listAccounts as listLocalAccounts } from '../offline/accountRepository'
import { listBudgets as listLocalBudgets } from '../offline/budgetRepository'
import { listCategories as listLocalCategories } from '../offline/categoryRepository'
import { listGoals as listLocalGoals } from '../offline/goalRepository'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { listTransactions as listLocalTransactions } from '../offline/transactionRepository'
import { mirrorTransactionToItem } from '../offline/transactionMapper'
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
  const allAccounts = await listLocalAccounts()
  // 比照後端儀表板只列未封存帳戶（list_account_reads 過濾 deleted_at）；已封存帳戶仍留在
  // allAccounts 供「最近交易」查帳戶名稱
  const accounts = allAccounts.filter((account) => !account.isClosed)
  // 已同步過的紀錄刪除時只標記 pending_delete（見 transactionRepository.ts::deleteTransaction、
  // budgetRepository.ts::deleteBudget、goalRepository.ts::deleteGoal），真正的刪除要等推送成功
  // 才發生；儀表板要排除掉，不然「刪除」看起來成功了但金額/預算/目標卡片還是把它算進去。
  // Account 不支援真正刪除（只有 close/reactivate），沒有 pending_delete，不需要過濾。
  const transactions = (await listLocalTransactions()).filter(
    (tx) => tx.syncStatus !== 'pending_delete',
  )
  const budgets = (await listLocalBudgets()).filter((b) => b.syncStatus !== 'pending_delete')
  const goals = (await listLocalGoals()).filter((g) => g.syncStatus !== 'pending_delete')

  const activeBudgetRecords = budgets.filter((b) => b.isActive)
  const categories = activeBudgetRecords.length > 0 ? await listLocalCategories() : []
  const activeBudgets = await Promise.all(
    activeBudgetRecords.map((b) => mirrorToSummary(b, transactions, categories)),
  )
  const activeGoals = (await Promise.all(goals.map((g) => mirrorToGoalItem(g))))
    .filter((g): g is NonNullable<typeof g> => g !== null)
    .filter((g) => g.status === 'active' || g.status === 'completed')

  const netWorth = accounts.reduce((sum, account) => {
    const signed =
      account.accountNature === 'asset' ? account.currentBalance : -account.currentBalance
    return sum + signed
  }, 0)

  // 用 Asia/Taipei 曆日判斷「本月」，跟後端 _month_range(TPE_TZ) 同語意，避免用裝置本地時區的
  // year/month 直接比對 UTC ISO 字串前綴（跨日界時會誤判，見 toTpeCalendarDateYmd 的說明）。
  const todayYmd = toTpeCalendarDateYmd(new Date().toISOString())
  const monthPrefix = todayYmd.slice(0, 7)
  const thisMonthTx = transactions.filter((tx) =>
    toTpeCalendarDateYmd(tx.transactionAt).startsWith(monthPrefix),
  )
  const monthlyIncome = thisMonthTx
    .filter((tx) => tx.transactionType === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0)
  const monthlyExpense = thisMonthTx
    .filter((tx) => tx.transactionType === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0)

  const recentTransactions = await Promise.all(
    [...transactions]
      .sort((a, b) => b.transactionAt.localeCompare(a.transactionAt))
      .slice(0, 5)
      .map(async (tx) => {
        const mapped = await mirrorTransactionToItem(tx)
        if (mapped) return mapped

        // 缺少來源帳戶時仍保留原本的交易摘要 fallback，不因此隱藏最近交易。
        const account = allAccounts.find((a) => a.clientUuid === tx.accountClientUuid)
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
      }),
  )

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
  const guard = useAsyncGuard()

  const fetchDashboard = async (): Promise<void> => {
    isLoading.value = true
    // 是否仍是最新一次 fetchDashboard() 呼叫，見 useAnalyticsDiet.ts 的同款註解
    let current = true
    try {
      // 讀取一律看 shouldReadLocalMirror（Local-Only 或已同步+本地鏡像偏好開啟都算），
      // 跟 Accounts/Budgets/Goals/Transactions 四個子項目的讀取分流同一套慣例，見 useFinanceAccessMode.ts。
      if (accessMode.shouldReadLocalMirror.value) {
        const localResult = await guard.run(() => buildLocalDashboard())
        current = localResult.ok
        if (!localResult.ok) return
        dashboard.value = localResult.value
        return
      }
      const apiResult = await guard.run(() => financeDashboardAPI.get())
      current = apiResult.ok
      if (!apiResult.ok) return
      if (apiResult.value.result) dashboard.value = apiResult.value.data
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '儀表板載入失敗')
    } finally {
      if (current) isLoading.value = false
    }
  }

  onMounted(() => fetchDashboard())

  return { dashboard, isLoading, fetchDashboard }
}
