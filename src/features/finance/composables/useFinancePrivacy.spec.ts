import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('useFinancePrivacy', () => {
  afterEach(() => vi.restoreAllMocks())

  it('本機儲存無法讀取時仍能載入並預設遮罩金額', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { useFinancePrivacy } = await import('./useFinancePrivacy')
    expect(useFinancePrivacy().amountHidden.value).toBe(true)
    expect(warning).toHaveBeenCalledOnce()
  })

  it('本機儲存寫入失敗時退回遮罩而不拋出未處理例外', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    const { useFinancePrivacy } = await import('./useFinancePrivacy')
    const state = useFinancePrivacy()
    state.toggleAmountHidden()
    expect(state.amountHidden.value).toBe(true)
    expect(warning).toHaveBeenCalledOnce()
  })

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
