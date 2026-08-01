/**
 * 帳戶餘額增減規則，逐條對照後端 FinanceTransactionService 移植（見
 * `_checked_cashflow_balance`／`_checked_stored_balance`／`_apply_balance`，
 * fatkai-api/app/features/finance/services/finance_transaction_service.py）。
 * 這是 Local-Only 模式裡最不能算錯的一段邏輯——弄錯正負號就是幫使用者算錯錢。
 */
import type { AccountNature } from '../types'

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** 負債帳戶（信用卡／貸款）的 current_balance 代表「欠多少」，不可低於零 */
function assertLiabilityNonNegative(nature: AccountNature, newBalance: number): void {
  if (nature === 'liability' && newBalance < 0) {
    throw new Error('此操作會使負債帳戶欠款低於零，請調整金額')
  }
}

/** 現金流方向：資產帳戶原方向套用；負債帳戶方向相反（expense 對負債帳戶代表欠款增加，不是減少） */
export function applyCashflowDelta(
  currentBalance: number,
  nature: AccountNature,
  delta: number,
): number {
  const effectiveDelta = nature === 'asset' ? delta : -delta
  const newBalance = round2(currentBalance + effectiveDelta)
  assertLiabilityNonNegative(nature, newBalance)
  return newBalance
}

/** 直接套用 stored balance，不依帳戶性質反轉方向（僅 adjustment_add/adjustment_sub 使用） */
export function applyStoredDelta(
  currentBalance: number,
  nature: AccountNature,
  delta: number,
): number {
  const newBalance = round2(currentBalance + delta)
  assertLiabilityNonNegative(nature, newBalance)
  return newBalance
}
