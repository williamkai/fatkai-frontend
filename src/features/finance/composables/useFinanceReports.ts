import { todayTpeYmd, toTpeCalendarDateYmd } from '@/core/utils/date'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeReportAPI } from '../api'
import { listCategories as listLocalCategories } from '../offline/categoryRepository'
import { listTransactions as listLocalTransactions } from '../offline/transactionRepository'
import type { FinanceCategoryMirrorRecord, FinanceTransactionMirrorRecord } from '../offline/types'
import type { CategoryBreakdownItem, MonthlyReport, MonthTrendItem, TrendReport } from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceReportsReturn {
  monthlyReport: Ref<MonthlyReport | null>
  trendReport: Ref<TrendReport | null>
  isMonthlyLoading: Ref<boolean>
  isTrendLoading: Ref<boolean>
  selectedYear: Ref<number>
  selectedMonth: Ref<number>
  trendMonths: Ref<number>
  fetchMonthly: () => Promise<void>
  fetchTrend: () => Promise<void>
}

/** 對齊後端 `decimal_round`：四捨五入到指定小數位，避免加總浮點誤差外洩到畫面。 */
function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

/** 以整數分計算百分比，再用整數除法實作後端 Decimal 的 HALF_UP。 */
function roundPercentageHalfUp(amount: number, total: number): number {
  const totalMinorUnits = BigInt(Math.round(total * 100))
  if (totalMinorUnits <= 0n) return 0

  const amountMinorUnits = BigInt(Math.round(Math.abs(amount) * 100))
  const scaledNumerator = amountMinorUnits * 1000n
  const quotient = scaledNumerator / totalMinorUnits
  const remainder = scaledNumerator % totalMinorUnits
  const roundedTenths = remainder * 2n >= totalMinorUnits ? quotient + 1n : quotient

  return (Math.sign(amount) * Number(roundedTenths)) / 10
}

/** 一次分組出「category_uuid → 加總金額」，逐分類佔比再依金額排序（比照後端 order_by desc('total')）。 */
function buildBreakdown(
  rows: FinanceTransactionMirrorRecord[],
  total: number,
  categoryByUuid: Map<string, FinanceCategoryMirrorRecord>,
): CategoryBreakdownItem[] {
  const sumsByCategory = new Map<string | null, number>()
  for (const tx of rows) {
    const key = tx.categoryClientUuid
    sumsByCategory.set(key, (sumsByCategory.get(key) ?? 0) + tx.amount)
  }

  const items: CategoryBreakdownItem[] = Array.from(sumsByCategory.entries()).map(
    ([categoryClientUuid, amount]) => {
      const category = categoryClientUuid ? categoryByUuid.get(categoryClientUuid) : undefined
      return {
        category_id: category ? localIdFromClientUuid(category.clientUuid) : null,
        category_name: category ? category.name : '未分類',
        category_icon: category ? category.icon : null,
        category_color: category ? category.color : null,
        amount: roundTo(amount, 2),
        percentage: total > 0 ? roundPercentageHalfUp(amount, total) : 0,
      }
    },
  )
  return items.sort((a, b) => b.amount - a.amount)
}

/**
 * Local-Only 月報表：從本地鏡像重算，比照後端 GetFinanceReportUseCase.get_monthly_report。
 * 月份邊界一律用 Asia/Taipei 曆日（toTpeCalendarDateYmd），跟後端 `_month_range` 的 TPE_TZ 同語意；
 * 只統計 income/expense 兩種類型，transfer／adjustment_* 不算收支（比照後端 transaction_type 篩選）。
 */
async function buildLocalMonthlyReport(year: number, month: number): Promise<MonthlyReport> {
  const [allTransactions, categories] = await Promise.all([
    listLocalTransactions(),
    listLocalCategories(),
  ])
  // 已同步過的交易刪除時只標記 pending_delete（見 transactionRepository.ts::deleteTransaction），
  // 真正的刪除要等推送成功才發生；報表要排除掉，不然「刪除」看起來成功了但金額還是算進月報表。
  const transactions = allTransactions.filter((tx) => tx.syncStatus !== 'pending_delete')
  const categoryByUuid = new Map(categories.map((c) => [c.clientUuid, c]))
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`

  const inMonth = transactions.filter((tx) =>
    toTpeCalendarDateYmd(tx.transactionAt).startsWith(monthPrefix),
  )
  const incomeRows = inMonth.filter((tx) => tx.transactionType === 'income')
  const expenseRows = inMonth.filter((tx) => tx.transactionType === 'expense')

  const totalIncome = incomeRows.reduce((sum, tx) => sum + tx.amount, 0)
  const totalExpense = expenseRows.reduce((sum, tx) => sum + tx.amount, 0)

  return {
    year,
    month,
    total_income: roundTo(totalIncome, 2),
    total_expense: roundTo(totalExpense, 2),
    balance: roundTo(totalIncome - totalExpense, 2),
    income_breakdown: buildBreakdown(incomeRows, totalIncome, categoryByUuid),
    expense_breakdown: buildBreakdown(expenseRows, totalExpense, categoryByUuid),
  }
}

/**
 * Local-Only 趨勢報表：從本地鏡像重算，比照後端 GetFinanceReportUseCase.get_trend_report。
 * 「現在」以裝置當下瞬時換算成 Asia/Taipei 曆日取得，跟後端 now_tpe() 同語意，避免裝置時區
 * 不是台北時造成起訖月份偏移。
 */
async function buildLocalTrendReport(monthsCount: number): Promise<TrendReport> {
  // 已同步過的交易刪除時只標記 pending_delete（見 transactionRepository.ts::deleteTransaction），
  // 真正的刪除要等推送成功才發生；趨勢報表要排除掉，不然「刪除」看起來成功了但金額還是算進趨勢。
  const transactions = (await listLocalTransactions()).filter(
    (tx) => tx.syncStatus !== 'pending_delete',
  )

  const sumsByMonth = new Map<string, { income: number; expense: number }>()
  for (const tx of transactions) {
    if (tx.transactionType !== 'income' && tx.transactionType !== 'expense') continue
    const ymd = toTpeCalendarDateYmd(tx.transactionAt)
    if (!ymd) continue
    const key = ymd.slice(0, 7)
    const entry = sumsByMonth.get(key) ?? { income: 0, expense: 0 }
    if (tx.transactionType === 'income') entry.income += tx.amount
    else entry.expense += tx.amount
    sumsByMonth.set(key, entry)
  }

  const todayYmd = toTpeCalendarDateYmd(new Date().toISOString())
  const [nowYearStr, nowMonthStr] = todayYmd.split('-')
  const nowYear = Number(nowYearStr)
  const nowMonth = Number(nowMonthStr)

  const totalMonthsOffset = nowYear * 12 + nowMonth - 1 - (monthsCount - 1)
  let yr = Math.floor(totalMonthsOffset / 12)
  let mo = (totalMonthsOffset % 12) + 1

  const items: MonthTrendItem[] = []
  for (let i = 0; i < monthsCount; i++) {
    const entry = sumsByMonth.get(`${yr}-${String(mo).padStart(2, '0')}`) ?? {
      income: 0,
      expense: 0,
    }
    items.push({
      year: yr,
      month: mo,
      income: roundTo(entry.income, 2),
      expense: roundTo(entry.expense, 2),
      balance: roundTo(entry.income - entry.expense, 2),
    })
    mo += 1
    if (mo > 12) {
      mo = 1
      yr += 1
    }
  }

  return { months: items }
}

export function useFinanceReports(): UseFinanceReportsReturn {
  const accessMode = useFinanceAccessMode()
  // 「這個月」以台北曆日為準（與本機鏡像的月份篩選、後端一致），不受裝置時區影響
  const [tpeYear, tpeMonth] = todayTpeYmd().split('-').map(Number) as [number, number]
  const monthlyReport = ref<MonthlyReport | null>(null)
  const trendReport = ref<TrendReport | null>(null)
  const isMonthlyLoading = ref(false)
  const isTrendLoading = ref(false)
  const selectedYear = ref(tpeYear)
  const selectedMonth = ref(tpeMonth)
  const trendMonths = ref(6)

  const monthlyGuard = useAsyncGuard()
  const trendGuard = useAsyncGuard()

  const fetchMonthly = async () => {
    isMonthlyLoading.value = true
    let current = true
    try {
      if (accessMode.shouldReadLocalMirror.value) {
        const localResult = await monthlyGuard.run(() =>
          buildLocalMonthlyReport(selectedYear.value, selectedMonth.value),
        )
        current = localResult.ok
        if (!localResult.ok) return
        monthlyReport.value = localResult.value
        return
      }
      const apiResult = await monthlyGuard.run(() =>
        financeReportAPI.getMonthly({ year: selectedYear.value, month: selectedMonth.value }),
      )
      current = apiResult.ok
      if (!apiResult.ok) return
      if (apiResult.value.result) monthlyReport.value = apiResult.value.data
    } catch (error: unknown) {
      // 失敗時清掉舊報表：畫面只依「報表是否存在」顯示，保留舊資料會把舊區間的數字顯示在新選取值下
      monthlyReport.value = null
      showComposableApiErrorToast(error, '月報表載入失敗')
    } finally {
      if (current) isMonthlyLoading.value = false
    }
  }

  const fetchTrend = async () => {
    isTrendLoading.value = true
    let current = true
    try {
      if (accessMode.shouldReadLocalMirror.value) {
        const localResult = await trendGuard.run(() => buildLocalTrendReport(trendMonths.value))
        current = localResult.ok
        if (!localResult.ok) return
        trendReport.value = localResult.value
        return
      }
      const apiResult = await trendGuard.run(() =>
        financeReportAPI.getTrend({ months: trendMonths.value }),
      )
      current = apiResult.ok
      if (!apiResult.ok) return
      if (apiResult.value.result) trendReport.value = apiResult.value.data
    } catch (error: unknown) {
      trendReport.value = null
      showComposableApiErrorToast(error, '趨勢報表載入失敗')
    } finally {
      if (current) isTrendLoading.value = false
    }
  }

  onMounted(async () => {
    await Promise.all([fetchMonthly(), fetchTrend()])
  })

  watch([selectedYear, selectedMonth], () => fetchMonthly())
  watch(trendMonths, () => fetchTrend())

  return {
    monthlyReport,
    trendReport,
    isMonthlyLoading,
    isTrendLoading,
    selectedYear,
    selectedMonth,
    trendMonths,
    fetchMonthly,
    fetchTrend,
  }
}
