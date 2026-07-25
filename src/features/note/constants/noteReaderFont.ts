/** 筆記 Markdown 內文閱讀字級（不影響全站與頁面 h1） */
export const NOTE_FONT_SIZE_REM_MIN = 0.625
export const NOTE_FONT_SIZE_REM_MAX = 2.5
export const NOTE_FONT_SIZE_REM_DEFAULT = 1.15
export const NOTE_FONT_SIZE_REM_STEP = 0.025

export const NOTE_CONTENT_LINE_HEIGHT = '1.85'

/** 舊版四檔 key（persist 遷移用） */
export type LegacyNoteFontSizeKey = 'sm' | 'md' | 'lg' | 'xl'

const LEGACY_REM_BY_KEY: Record<LegacyNoteFontSizeKey, number> = {
  sm: 1,
  md: 1.15,
  lg: 1.3,
  xl: 1.45,
}

const ROOT_FONT_SIZE_PX = 16

export function clampNoteFontSizeRem(rem: number): number {
  if (!Number.isFinite(rem)) return NOTE_FONT_SIZE_REM_DEFAULT

  const rounded = Number(
    (Math.round(rem / NOTE_FONT_SIZE_REM_STEP) * NOTE_FONT_SIZE_REM_STEP).toFixed(3),
  )
  return Math.max(NOTE_FONT_SIZE_REM_MIN, Math.min(rounded, NOTE_FONT_SIZE_REM_MAX))
}

export function formatNoteFontSizeRem(rem: number): string {
  const clamped = clampNoteFontSizeRem(rem)
  const decimals = Number.isInteger(clamped) ? 0 : 3
  const trimmed = parseFloat(clamped.toFixed(decimals))
  return `${trimmed}rem`
}

export function formatNoteFontSizeTooltip(rem: number): string {
  const clamped = clampNoteFontSizeRem(rem)
  const px = Math.round(clamped * ROOT_FONT_SIZE_PX)
  return `${formatNoteFontSizeRem(clamped)} (${px}px)`
}

/** 從 persist 還原的舊狀態或無效數值推算 rem */
export function resolveNoteFontSizeRem(state: {
  fontSizeRem?: unknown
  fontSizeKey?: unknown
}): number {
  if (typeof state.fontSizeRem === 'number' && Number.isFinite(state.fontSizeRem)) {
    return clampNoteFontSizeRem(state.fontSizeRem)
  }
  const key = state.fontSizeKey
  if (typeof key === 'string' && key in LEGACY_REM_BY_KEY) {
    return clampNoteFontSizeRem(LEGACY_REM_BY_KEY[key as LegacyNoteFontSizeKey])
  }
  return NOTE_FONT_SIZE_REM_DEFAULT
}
