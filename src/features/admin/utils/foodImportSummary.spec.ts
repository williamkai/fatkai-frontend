import { describe, expect, it } from 'vitest'

import type { FoodImportOptions, FoodImportResult } from '../types'
import { describeImportEffects } from './foodImportSummary'

const options = (overrides: Partial<FoodImportOptions> = {}): FoodImportOptions => ({
  on_existing: 'update',
  include_edited: false,
  update_forks: false,
  update_brand: false,
  ...overrides,
})

const dryRun: FoodImportResult = {
  dry_run: true,
  created: 3,
  linked: 1,
  updated: 5,
  skipped: 2,
  forks_updated: 4,
  failed: 0,
  items: [],
}

describe('describeImportEffects', () => {
  it('略過模式只說明不更新既有商品', () => {
    expect(describeImportEffects(options({ on_existing: 'skip' }), dryRun)).toEqual([
      '已存在的商品：略過，只新增尚未存在的商品',
    ])
  })

  it('每個有影響範圍的選項都要明列', () => {
    const text = describeImportEffects(
      options({ include_edited: true, update_forks: true, update_brand: true }),
      null,
    ).join('\n')

    expect(text).toContain('覆蓋人工修改')
    expect(text).toContain('私人 Fork')
    expect(text).toContain('改寫食物名稱與品牌')
  })

  it('沒勾的危險選項不出現', () => {
    const text = describeImportEffects(options(), null).join('\n')

    expect(text).not.toContain('覆蓋人工修改')
    expect(text).not.toContain('私人 Fork')
    expect(text).not.toContain('改寫')
  })

  it('附上試跑的新建／更新／Fork 更新筆數', () => {
    const text = describeImportEffects(options(), dryRun).join('\n')

    expect(text).toContain('新建 3')
    expect(text).toContain('更新 5')
    expect(text).toContain('Fork 更新 4')
  })
})
