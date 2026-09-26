import { describe, expect, it } from 'vitest'
import { applyCashflowDelta, applyStoredDelta } from './financeBalance'

describe('applyCashflowDelta', () => {
  it('資產帳戶：正向 delta（收入）直接加上餘額', () => {
    expect(applyCashflowDelta(1000, 'asset', 500)).toBe(1500)
  })

  it('資產帳戶：負向 delta（支出）直接扣除餘額', () => {
    expect(applyCashflowDelta(1000, 'asset', -500)).toBe(500)
  })

  it('負債帳戶：支出的負向 delta 應該讓欠款增加，而不是減少（對照後端同名測試）', () => {
    // 對照 fatkai-api tests/services/test_finance_transaction_service.py
    // test_delta_balance_given_liability_expense_delta_will_increase_debt
    expect(applyCashflowDelta(1000, 'liability', -500)).toBe(1500)
  })

  it('負債帳戶：收入的正向 delta 應該讓欠款減少（例如刷卡消費被沖銷/退款）', () => {
    expect(applyCashflowDelta(1000, 'liability', 500)).toBe(500)
  })

  it('轉帳：來源帳戶用負 delta、目標帳戶用正 delta，兩者各自依帳戶性質套用方向', () => {
    // 模擬 _apply_transfer_balance：from 用 -amount，to 用 +amount
    const fromNext = applyCashflowDelta(2000, 'asset', -300)
    const toNext = applyCashflowDelta(500, 'asset', 300)
    expect(fromNext).toBe(1700)
    expect(toNext).toBe(800)
  })

  it('負債帳戶餘額（欠款）不可低於零：income 方向（正 delta）對負債帳戶是減少欠款，減過頭要擋下來', () => {
    // 負債帳戶的 income 方向會反轉成「還款」語意：effectiveDelta = -200，100 - 200 = -100，不合法
    expect(() => applyCashflowDelta(100, 'liability', 200)).toThrow('負債帳戶欠款低於零')
  })

  it('資產帳戶餘額可以是負數（例如允許透支的情境不受此檢查限制）', () => {
    expect(applyCashflowDelta(100, 'asset', -500)).toBe(-400)
  })

  it('四捨五入至小數 2 位，跟後端 normalize_finance_amount 對齊', () => {
    expect(applyCashflowDelta(100.005, 'asset', 0.001)).toBeCloseTo(100.01, 2)
  })
})

describe('applyStoredDelta', () => {
  it('不依帳戶性質反轉方向：資產帳戶直接套用 delta', () => {
    expect(applyStoredDelta(1000, 'asset', 200)).toBe(1200)
  })

  it('不依帳戶性質反轉方向：負債帳戶也直接套用 delta（跟 applyCashflowDelta 行為不同）', () => {
    // adjustment_add/adjustment_sub 是直接修正 stored balance，不像 income/expense 會依負債方向反轉
    expect(applyStoredDelta(1000, 'liability', 200)).toBe(1200)
    expect(applyStoredDelta(1000, 'liability', -200)).toBe(800)
  })

  it('負債帳戶餘額（欠款）不可低於零', () => {
    expect(() => applyStoredDelta(100, 'liability', -200)).toThrow('負債帳戶欠款低於零')
  })
})

describe('餘額捨入對齊後端 Decimal ROUND_HALF_UP（FIN-OPT-04）', () => {
  it('十進位半數進位，不受二進位浮點誤差影響', () => {
    expect(applyCashflowDelta(1, 'asset', 0.005)).toBe(1.01)
    expect(applyStoredDelta(1, 'asset', 0.005)).toBe(1.01)
  })

  it('負數半數遠離零捨入', () => {
    expect(applyStoredDelta(0, 'asset', -0.005)).toBe(-0.01)
  })
})
