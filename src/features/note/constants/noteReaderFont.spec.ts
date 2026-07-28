import { describe, expect, it } from 'vitest'
import {
  clampNoteFontSizeRem,
  formatNoteFontSizeRem,
  formatNoteFontSizeTooltip,
  NOTE_FONT_SIZE_REM_DEFAULT,
  NOTE_FONT_SIZE_REM_MAX,
  NOTE_FONT_SIZE_REM_MIN,
  resolveNoteFontSizeRem,
} from './noteReaderFont'

describe('noteReaderFont', () => {
  it('字級依 0.025 步進四捨五入並限制上下界', () => {
    expect(clampNoteFontSizeRem(0.1)).toBe(NOTE_FONT_SIZE_REM_MIN)
    expect(clampNoteFontSizeRem(3)).toBe(NOTE_FONT_SIZE_REM_MAX)
    expect(clampNoteFontSizeRem(1.137)).toBe(1.125)
    expect(clampNoteFontSizeRem(1.139)).toBe(1.15)
  })

  it('格式化 rem 與對應 px tooltip，不殘留浮點尾數', () => {
    expect(formatNoteFontSizeRem(1)).toBe('1rem')
    expect(formatNoteFontSizeRem(1.15)).toBe('1.15rem')
    expect(formatNoteFontSizeTooltip(1.15)).toBe('1.15rem (18px)')
  })

  it('hydrate 優先使用有效 rem，否則遷移舊 key 或回預設', () => {
    expect(resolveNoteFontSizeRem({ fontSizeRem: 1.333, fontSizeKey: 'sm' })).toBe(1.325)
    expect(resolveNoteFontSizeRem({ fontSizeKey: 'lg' })).toBe(1.3)
    expect(resolveNoteFontSizeRem({ fontSizeKey: 'invalid' })).toBe(NOTE_FONT_SIZE_REM_DEFAULT)
    expect(resolveNoteFontSizeRem({ fontSizeRem: Number.NaN })).toBe(NOTE_FONT_SIZE_REM_DEFAULT)
    expect(resolveNoteFontSizeRem({ fontSizeRem: Number.POSITIVE_INFINITY })).toBe(
      NOTE_FONT_SIZE_REM_DEFAULT,
    )
  })
})
