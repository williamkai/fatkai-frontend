import { describe, expect, it } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import {
  GUIDE_MODULE_CATEGORY_LABEL,
  GUIDE_MODULE_ICONS,
  GUIDE_MODULES,
  getGuideScrollToc,
  guideHubLinks,
  normalizeGuidePath,
} from './guideModules'

describe('guideModules', () => {
  it('涵蓋所有系統模組且代碼唯一，每個項目都有圖示、分類與簡介', () => {
    const codes = GUIDE_MODULES.map(({ code }) => code)

    expect(new Set(codes).size).toBe(codes.length)
    expect([...codes].sort()).toEqual(Object.values(SystemModuleCode).sort())
    GUIDE_MODULES.forEach((module) => {
      expect(GUIDE_MODULE_ICONS[module.code]).toMatch(/^\/images\//)
      expect(GUIDE_MODULE_CATEGORY_LABEL[module.category]).toBeTruthy()
      expect(module.summary).toBeTruthy()
    })
  })

  it('手寫過說明的模組排在最前面且保留原順序，其餘模組自動補在後面', () => {
    const codes = GUIDE_MODULES.map(({ code }) => code)

    expect(codes.slice(0, 6)).toEqual([
      SystemModuleCode.DIET_LOG,
      SystemModuleCode.FOOD_LIB,
      SystemModuleCode.EXERCISE_LIB,
      SystemModuleCode.WORKOUT_LOG,
      SystemModuleCode.BODY_METRIC,
      SystemModuleCode.NOTE,
    ])
    const finance = GUIDE_MODULES.find(({ code }) => code === SystemModuleCode.FINANCE)
    expect(finance).toMatchObject({ category: 'other', routePath: null, bullets: [] })
    expect(finance?.guideLink).toBeUndefined()
  })

  it('手寫過說明的模組都有入口與指南連結', () => {
    GUIDE_MODULES.slice(0, 6).forEach((module) => {
      expect(module.routePath).toMatch(/^\//)
      expect(module.guideLink?.name).toBeTruthy()
      expect(module.bullets.length).toBeGreaterThan(0)
    })
  })

  it.each([
    ['/guide', '/guide'],
    ['/guide/', '/guide'],
    ['/guide/diet///', '/guide/diet'],
    ['', '/guide'],
  ])('normalizeGuidePath 將 %s 正規化為 %s', (input, expected) => {
    expect(normalizeGuidePath(input)).toBe(expected)
  })

  it('每篇指南 hub link 都有對應本頁目錄，未知路徑安全回退到總指南', () => {
    guideHubLinks.forEach(({ path, text }) => {
      const toc = getGuideScrollToc(path)
      expect(toc.length).toBeGreaterThan(0)
      expect(toc[0]).toMatchObject({
        level: 1,
        path: normalizeGuidePath(path),
        text,
      })
    })

    expect(getGuideScrollToc('/guide/not-found')).toBe(getGuideScrollToc('/guide'))
  })
})
