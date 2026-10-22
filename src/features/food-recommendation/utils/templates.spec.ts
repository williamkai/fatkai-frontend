import { describe, expect, it } from 'vitest'
import { TEMPLATE_PRESETS } from '../constants'
import { resolveTemplatePresets } from './templates'

interface CategoryStub {
  id: number
  code: string
}

const ALL_CODES = [
  'main_meal',
  'rice_roll',
  'bread_sandwich',
  'hot_food',
  'side_dish',
  'egg',
  'fresh_salad',
  'beverage',
  'dairy',
]

const toCategories = (codes: string[]): CategoryStub[] =>
  codes.map((code, index) => ({ id: index + 1, code }))

const idOf = (code: string): number => ALL_CODES.indexOf(code) + 1

describe('resolveTemplatePresets', () => {
  it('分類全存在：三個選項都解析成 id，只買 1 樣不限分類', () => {
    const result = resolveTemplatePresets(TEMPLATE_PRESETS, toCategories(ALL_CODES))

    expect(result.map((preset) => preset.key)).toEqual([
      'single',
      'staple_beverage',
      'staple_side_beverage',
    ])
    expect(result[0]?.template).toEqual({ slots: [{}] })
    expect(result[1]?.template).toEqual({
      slots: [
        { category_ids: ['main_meal', 'rice_roll', 'bread_sandwich', 'hot_food'].map(idOf) },
        { category_ids: ['beverage', 'dairy'].map(idOf) },
      ],
    })
    expect(result[2]?.template.slots).toHaveLength(3)
    expect(result[2]?.template.slots[1]).toEqual({
      category_ids: ['side_dish', 'egg', 'fresh_salad'].map(idOf),
    })
  })

  it('部分 code 缺失：略過缺的 code，保留其餘', () => {
    const result = resolveTemplatePresets(
      TEMPLATE_PRESETS,
      toCategories(['main_meal', 'hot_food', 'beverage', 'side_dish']),
    )

    const stapleBeverage = result.find((preset) => preset.key === 'staple_beverage')
    expect(stapleBeverage?.template.slots).toEqual([
      { category_ids: [1, 2] },
      { category_ids: [3] },
    ])
  })

  it('整個 Slot 群組缺失：該選項整個隱藏，其他選項不受影響', () => {
    const result = resolveTemplatePresets(TEMPLATE_PRESETS, toCategories(['main_meal', 'beverage']))

    expect(result.map((preset) => preset.key)).toEqual(['single', 'staple_beverage'])
  })

  it('分類清單為空：只剩不限分類的「只買 1 樣」', () => {
    const result = resolveTemplatePresets(TEMPLATE_PRESETS, [])

    expect(result.map((preset) => preset.key)).toEqual(['single'])
    expect(result[0]?.template).toEqual({ slots: [{}] })
  })

  it('已停用的分類不參與解析', () => {
    const result = resolveTemplatePresets(TEMPLATE_PRESETS, [
      { id: 1, code: 'main_meal', is_active: false },
      { id: 2, code: 'beverage', is_active: true },
    ])

    expect(result.map((preset) => preset.key)).toEqual(['single'])
  })
})
