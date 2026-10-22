import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addDaysToYmd,
  clampYmdRangeOnChange,
  encodeDateToApiIsoUtc,
  encodeTpeYmdAndTimeToApiIsoUtc,
  formatTpeYmdLabel,
  formatUtcIsoToTpeHms,
  formatDateLocal,
  formatUtcIsoToTpeDateTime,
  formatUtcIsoToTpeHm,
  formatUtcIsoToTpeYmd,
  nowTpeHm,
  tpeWallClockAsLocalDate,
  parseUtcIsoToDate,
  getInclusiveCalendarDaySpan,
  resolveManualEndDateYmd,
  timeHHmmToMinutes,
  toTpeCalendarDateYmd,
  todayTpeYmd,
  isAfterTpeToday,
} from './date'

describe('date utils', () => {
  it('以本地欄位格式化日曆元件的曆日', () => {
    const date = new Date(2026, 0, 2, 3, 4, 5)

    expect(formatDateLocal(date)).toBe('2026-01-02')
  })

  it('API UTC ISO encode／parse 保留同一瞬時，無效或空值回傳 null', () => {
    const date = new Date(2026, 0, 2, 3, 4, 5)
    const iso = encodeDateToApiIsoUtc(date)

    expect(iso).toBe(date.toISOString())
    expect(parseUtcIsoToDate(iso)?.getTime()).toBe(date.getTime())
    expect(parseUtcIsoToDate('')).toBeNull()
    expect(parseUtcIsoToDate('not-a-date')).toBeNull()
  })

  it('UTC ISO 一律以台北日曆與鐘面顯示，與裝置時區無關', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    // UTC 16:30 → 台北隔天 00:30
    const iso = '2026-07-25T16:30:00Z'

    expect(formatUtcIsoToTpeYmd(iso)).toBe('2026-07-26')
    expect(formatUtcIsoToTpeHm(iso)).toBe('00:30')
    expect(formatUtcIsoToTpeDateTime(iso)).toBe('2026-07-26 00:30')
    expect(formatUtcIsoToTpeDateTime('not-a-date')).toBe('')
    vi.unstubAllEnvs()
  })

  it('toTpeCalendarDateYmd 固定用 Asia/Taipei（UTC+8）曆日，跟裝置本地時區無關', () => {
    expect(toTpeCalendarDateYmd('2026-07-25T04:00:00Z')).toBe('2026-07-25')
    // UTC 16:00 加 8 小時跨過午夜，台北曆日應為隔天
    expect(toTpeCalendarDateYmd('2026-07-25T16:00:00Z')).toBe('2026-07-26')
    // 剛好卡在邊界：UTC 15:59:59 仍是台北同一天
    expect(toTpeCalendarDateYmd('2026-07-25T15:59:59Z')).toBe('2026-07-25')
    expect(toTpeCalendarDateYmd('not-a-date')).toBe('')
  })

  it('getInclusiveCalendarDaySpan 以曆日而非經過時數計算含首尾天數，無效日期回傳 NaN', () => {
    expect(getInclusiveCalendarDaySpan('2026-03-08', '2026-03-09')).toBe(2)
    expect(getInclusiveCalendarDaySpan('2026-01-01', '2026-12-31')).toBe(365)
    expect(getInclusiveCalendarDaySpan('not-a-date', '2026-03-01')).toBeNaN()
  })

  it('HH:mm 轉分鐘會取前五碼並拒絕格式或範圍錯誤', () => {
    expect(timeHHmmToMinutes('09:30')).toBe(570)
    expect(timeHHmmToMinutes('23:59:30')).toBe(1439)
    expect(Number.isNaN(timeHHmmToMinutes('invalid'))).toBe(true)
    expect(Number.isNaN(timeHHmmToMinutes('24:00'))).toBe(true)
    expect(Number.isNaN(timeHHmmToMinutes('09:60'))).toBe(true)
  })

  it('加減日處理月底、閏年與跨年，無效曆日維持原值', () => {
    expect(addDaysToYmd('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDaysToYmd('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysToYmd('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDaysToYmd('2026-02-31', 1)).toBe('2026-02-31')
    expect(addDaysToYmd('invalid', 1)).toBe('invalid')
  })

  it('日期區間反轉時夾齊另一端，空值不誤改', () => {
    expect(
      clampYmdRangeOnChange({ start: '2026-07-01', end: '2026-07-10' }, 'start', '2026-07-20'),
    ).toEqual({ start: '2026-07-20', end: '2026-07-20' })
    expect(
      clampYmdRangeOnChange({ start: '2026-07-10', end: '2026-07-20' }, 'end', '2026-07-01'),
    ).toEqual({ start: '2026-07-01', end: '2026-07-01' })
    expect(clampYmdRangeOnChange({ start: '', end: '2026-07-20' }, 'end', '')).toEqual({
      start: '',
      end: '',
    })
  })

  it('補登結束時間早於開始時間時跨到隔日，無效時間不跨日', () => {
    expect(resolveManualEndDateYmd('2026-07-25', '23:30', '00:30')).toBe('2026-07-26')
    expect(resolveManualEndDateYmd('2026-07-25', '09:00', '10:00')).toBe('2026-07-25')
    expect(resolveManualEndDateYmd('2026-07-25', 'invalid', '10:00')).toBe('2026-07-25')
  })
})

describe('isAfterTpeToday', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('以台北今天為界：明天起為未來，今天與過去可選（F-C05）', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-01T02:00:00Z'))

    expect(isAfterTpeToday(new Date(2026, 8, 2))).toBe(true)
    expect(isAfterTpeToday(new Date(2026, 8, 1))).toBe(false)
    expect(isAfterTpeToday(new Date(2026, 7, 31))).toBe(false)
  })
})

describe('todayTpeYmd', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('以 Asia/Taipei 曆日為準，與裝置時區無關（L-066／L-019／L-070）', () => {
    // UTC 2026-09-01 02:00：台北 09-01 10:00；洛杉磯仍是 08-31 19:00
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-01T02:00:00Z'))

    expect(todayTpeYmd()).toBe('2026-09-01')
    expect(nowTpeHm()).toBe('10:00')
    const wall = tpeWallClockAsLocalDate()
    expect([wall.getFullYear(), wall.getMonth() + 1, wall.getDate(), wall.getHours()]).toEqual([
      2026, 9, 1, 10,
    ])
  })

  it('S27：跨裝置時區仍以台北鐘面編碼，保留秒數且拒絕錯誤曆日', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    expect(formatUtcIsoToTpeHms('2026-09-01T02:03:04Z')).toBe('10:03:04')
    expect(encodeTpeYmdAndTimeToApiIsoUtc('2026-09-01', '10:03:04')).toBe(
      '2026-09-01T02:03:04.000Z',
    )
    expect(encodeTpeYmdAndTimeToApiIsoUtc('2026-09-01', '10:03')).toBe('2026-09-01T02:03:00.000Z')
    expect(() => encodeTpeYmdAndTimeToApiIsoUtc('2026-02-30', '10:00')).toThrow()
    expect(() => encodeTpeYmdAndTimeToApiIsoUtc('2026-09-01', '24:00')).toThrow()
  })

  it('台北跨日邊界：UTC 15:59 仍是當日，16:00 進入隔日', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-01T15:59:59Z'))
    expect(todayTpeYmd()).toBe('2026-09-01')
    vi.setSystemTime(new Date('2026-09-01T16:00:00Z'))
    expect(todayTpeYmd()).toBe('2026-09-02')
  })

  it('formatTpeYmdLabel：今天／昨天以台北日期判斷，不受裝置時區影響', () => {
    vi.stubEnv('TZ', 'America/Chicago')
    vi.useFakeTimers()
    // 台北 2026-10-22 03:00，裝置（UTC-5）仍是 10-21
    vi.setSystemTime(new Date('2026-10-21T19:00:00Z'))
    expect(formatTpeYmdLabel('2026-10-22')).toBe('今天')
    expect(formatTpeYmdLabel('2026-10-21')).toBe('昨天')
    expect(formatTpeYmdLabel('2026-10-19')).toBe('10月19日 (週一)')
  })
})
