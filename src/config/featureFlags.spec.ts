import { afterEach, describe, expect, it, vi } from 'vitest'
import { isShopEnabled } from './featureFlags'

afterEach((): void => {
  vi.unstubAllEnvs()
})

describe('isShopEnabled', (): void => {
  it.each([
    { value: 'true', isDev: true, expected: true },
    { value: 'true', isDev: false, expected: true },
    { value: 'false', isDev: true, expected: false },
    { value: 'false', isDev: false, expected: false },
    { value: undefined, isDev: true, expected: true },
    { value: undefined, isDev: false, expected: false },
    { value: '', isDev: false, expected: false },
    { value: 'TRUE', isDev: false, expected: false },
  ])('$value / DEV=$isDev → $expected', ({ value, isDev, expected }): void => {
    expect(isShopEnabled({ VITE_SHOP_ENABLED: value, DEV: isDev })).toBe(expected)
  })

  it('預設讀取 Vite 注入的環境變數', (): void => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_SHOP_ENABLED', 'true')
    expect(isShopEnabled()).toBe(true)
    vi.stubEnv('VITE_SHOP_ENABLED', 'false')
    expect(isShopEnabled()).toBe(false)
  })
})
