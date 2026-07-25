import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('useFinancePrivacy', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.resetModules()
  })

  it('未設定時預設隱藏金額', async () => {
    const { useFinancePrivacy } = await import('./useFinancePrivacy')
    const state = useFinancePrivacy()

    expect(state.amountHidden.value).toBe(true)
    expect(state.maskAmount('$1,234')).toBe('****')
  })

  it('只有明確的 false 會在初始化時顯示金額', async () => {
    localStorage.setItem('finance_amount_hidden', 'false')
    const { useFinancePrivacy } = await import('./useFinancePrivacy')
    const state = useFinancePrivacy()

    expect(state.amountHidden.value).toBe(false)
    expect(state.maskAmount('$1,234')).toBe('$1,234')
  })

  it('切換狀態會供所有 consumer 共用並寫回 storage', async () => {
    const { useFinancePrivacy } = await import('./useFinancePrivacy')
    const first = useFinancePrivacy()
    const second = useFinancePrivacy()

    first.toggleAmountHidden()

    expect(first.amountHidden.value).toBe(false)
    expect(second.amountHidden.value).toBe(false)
    expect(localStorage.getItem('finance_amount_hidden')).toBe('false')
  })
})
