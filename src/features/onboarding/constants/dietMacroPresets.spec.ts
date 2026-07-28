import { describe, expect, it } from 'vitest'

import { DIET_MACRO_PRESETS } from './dietMacroPresets'

describe('DIET_MACRO_PRESETS', () => {
  it('每個 preset id 唯一、比例皆為有限非負數且總和為 100%', () => {
    const ids = DIET_MACRO_PRESETS.map(({ id }) => id)

    expect(new Set(ids).size).toBe(ids.length)
    DIET_MACRO_PRESETS.forEach((preset) => {
      const ratios = [preset.carbs_ratio, preset.protein_ratio, preset.fat_ratio]
      expect(ratios.every((ratio) => Number.isFinite(ratio) && ratio >= 0)).toBe(true)
      expect(ratios.reduce((total, ratio) => total + ratio, 0)).toBe(100)
      expect(preset.label.trim()).not.toBe('')
      expect(preset.description.trim()).not.toBe('')
    })
  })
})
