import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  customerEntry,
  customerEntrySoldOut,
  customerEntryStopped,
  customerEntryStoppedAndSoldOut,
  customerSession,
} from '../test/customerMenuFixtures'
import { customerMenuEntryStatus, formatCustomerSession } from './customerMenu'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('顧客餐次與菜色顯示', () => {
  it('停止供應優先於售完；開放的菜顯示剩餘份數（L6）', () => {
    expect(customerMenuEntryStatus(customerEntry)).toBe('剩 30 份')
    expect(customerMenuEntryStatus(customerEntrySoldOut)).toBe('已售完')
    expect(customerMenuEntryStatus(customerEntryStopped)).toBe('已停止供應')
    expect(customerMenuEntryStatus(customerEntryStoppedAndSoldOut)).toBe('已停止供應')
  })

  it('UTC 裝置跨台北午夜後，今天、明天、星期與各時間仍使用台北（L13）', () => {
    vi.stubEnv('TZ', 'UTC')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-02T16:30:00Z'))
    expect(new Date().getDate()).toBe(2)
    expect(formatCustomerSession(customerSession)).toEqual({
      serviceDate: '11月4日 (週三)',
      dayLabel: '明天',
      mealType: '午餐',
      pickupWindow: '11:30–13:30',
      orderCutoff: '2026-11-04 10:30',
    })
    expect(formatCustomerSession({ ...customerSession, service_date: '2026-11-03' }).dayLabel).toBe(
      '今天',
    )
    expect(
      formatCustomerSession({ ...customerSession, service_date: '2026-11-05' }).dayLabel,
    ).toBeNull()
  })
})
