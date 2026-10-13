/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  CHART_ACCENT_COLORS,
  CHART_FLOW_COLORS,
  CHART_MACRO_COLORS,
  CHART_STATUS_COLORS,
  chartGridColor,
  chartLabelColor,
  chartRemainderColor,
  themedColor,
} from './chartTheme'

function cssToken(name: string): string {
  const match = tokensCss.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))
  if (!match?.[1]) throw new Error(`tokens.css 找不到 --${name}`)
  return match[1].toLowerCase()
}

// vitest 對 CSS 檔（含 ?raw）回傳空字串，直接讀檔才能比對 tokens.css 的實際內容
const tokensCss = readFileSync(resolve(process.cwd(), 'src/assets/styles/tokens.css'), 'utf8')

describe('chartTheme（N12）', () => {
  it('語意狀態色與 tokens.css 的 --status-* 相同，卡片進度條（CSS 變數）與圖表不會出現色差', () => {
    for (const [name, value] of Object.entries(CHART_STATUS_COLORS)) {
      expect(cssToken(`status-${name}`)).toBe(value)
    }
  })

  it('組合色盤沿用語意狀態色', () => {
    expect([...CHART_FLOW_COLORS]).toEqual([
      CHART_STATUS_COLORS.success,
      CHART_STATUS_COLORS.danger,
      CHART_STATUS_COLORS.primary,
    ])
    expect([...CHART_MACRO_COLORS]).toEqual([
      CHART_STATUS_COLORS.success,
      CHART_STATUS_COLORS.warning,
      CHART_STATUS_COLORS.primary,
    ])
  })

  it('強調色的亮色版與語意狀態色一致；深色版是不同色階（深色背景維持對比）', () => {
    expect(CHART_ACCENT_COLORS.primary.light).toBe(CHART_STATUS_COLORS.primary)
    expect(CHART_ACCENT_COLORS.success.light).toBe(CHART_STATUS_COLORS.success)
    expect(CHART_ACCENT_COLORS.warning.light).toBe(CHART_STATUS_COLORS.warning)
    expect(CHART_ACCENT_COLORS.primary.dark).not.toBe(CHART_ACCENT_COLORS.primary.light)
  })

  it('themedColor 與各 isDark 函式依亮暗色回傳對應值', () => {
    expect(themedColor(CHART_ACCENT_COLORS.primary, false)).toBe('#6366f1')
    expect(themedColor(CHART_ACCENT_COLORS.primary, true)).toBe('#818cf8')
    expect(chartLabelColor(false)).toBe('#374151')
    expect(chartLabelColor(true)).toBe('#e4e4e7')
    expect(chartGridColor(false)).toBe('#f3f4f6')
    expect(chartGridColor(true)).toBe('#3f3f46')
    expect(chartRemainderColor(false, false)).toBe('#e0e7ff')
    expect(chartRemainderColor(true, false)).toBe('#3f3f46')
    expect(chartRemainderColor(false, true)).toBe('#e5e7eb')
    expect(chartRemainderColor(true, true)).toBe('#52525b')
  })

  it('tokens.css 的分頁主題色提供 indigo／orange／blue／green 四種', () => {
    for (const theme of ['indigo', 'orange', 'blue', 'green']) {
      expect(cssToken(`accent-${theme}`)).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
