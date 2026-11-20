import { describe, expect, it } from 'vitest'
import { createFinanceCategory } from '../test/fixtures'
import { buildCategoryFilterGroups } from './categoryFilterOptions'

describe('buildCategoryFilterGroups', () => {
  const categories = [
    createFinanceCategory({ id: 1, name: '餐飲', category_type: 'expense' }),
    createFinanceCategory({ id: 2, name: '交通', category_type: 'expense' }),
    createFinanceCategory({ id: 3, name: '早餐', category_type: 'expense', parent_id: 1 }),
    createFinanceCategory({ id: 4, name: '薪資', category_type: 'income', icon: '💰' }),
  ]

  it('依支出、收入分組，子分類緊接在父分類之後並縮排', () => {
    const groups = buildCategoryFilterGroups(categories)
    expect(groups.map((g) => g.label)).toEqual(['支出分類', '收入分類'])
    expect(groups[0]?.options.map((o) => [o.value, o.label])).toEqual([
      [1, '餐飲'],
      [3, '　└ 早餐'],
      [2, '交通'],
    ])
    expect(groups[1]?.options.map((o) => o.label)).toEqual(['💰 薪資'])
  })

  it('指定交易類型時只回傳該類型的分組', () => {
    expect(buildCategoryFilterGroups(categories, 'income').map((g) => g.categoryType)).toEqual([
      'income',
    ])
  })

  it('父分類不在清單中的子分類視為頂層，不會消失', () => {
    const groups = buildCategoryFilterGroups([
      createFinanceCategory({ id: 9, name: '孤兒', parent_id: 99 }),
    ])
    expect(groups[0]?.options.map((o) => o.value)).toEqual([9])
  })
})
