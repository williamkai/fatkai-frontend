import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseLifeCalculatorGranularityReturn } from './useLifeCalculatorGranularity'

const STORAGE_KEY = 'life_calculator_granularity'

async function freshImport(): Promise<UseLifeCalculatorGranularityReturn> {
  vi.resetModules()
  const module = await import('./useLifeCalculatorGranularity')
  return module.useLifeCalculatorGranularity()
}

describe('useLifeCalculatorGranularity', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('localStorage 沒有任何值時，預設 granularity 為 month', async () => {
    const { granularity } = await freshImport()

    expect(granularity.value).toBe('month')
  })

  it('localStorage 已有合法值時，初始 granularity 讀取該值', async () => {
    localStorage.setItem(STORAGE_KEY, 'week')

    const { granularity } = await freshImport()

    expect(granularity.value).toBe('week')
  })

  it('localStorage 存在不合法值時，回退為預設值 month', async () => {
    localStorage.setItem(STORAGE_KEY, 'century')

    const { granularity } = await freshImport()

    expect(granularity.value).toBe('month')
  })

  it('setGranularity 會更新目前值並寫入 localStorage', async () => {
    const { granularity, setGranularity } = await freshImport()

    setGranularity('year')

    expect(granularity.value).toBe('year')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('year')
  })

  it('localStorage.getItem 拋出例外時安全回退為預設值，不中斷初始化', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('privacy mode blocked storage')
    })

    const { granularity } = await freshImport()

    expect(granularity.value).toBe('month')
    spy.mockRestore()
  })

  it('localStorage.setItem 拋出例外時，記憶體內狀態仍會更新（僅無法持久化）', async () => {
    const { granularity, setGranularity } = await freshImport()
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })

    expect(() => setGranularity('week')).not.toThrow()
    expect(granularity.value).toBe('week')

    spy.mockRestore()
  })
})
