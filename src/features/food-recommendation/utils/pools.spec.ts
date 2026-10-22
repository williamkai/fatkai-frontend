import { describe, expect, it } from 'vitest'
import { makePool } from '../test/fixtures'
import { groupPoolsByTemplate } from './pools'

describe('groupPoolsByTemplate', () => {
  it('沒有候選池時回傳空陣列', () => {
    expect(groupPoolsByTemplate([])).toEqual([])
  })

  it('依 template_index 分組，組內與組間都依索引排序', () => {
    const grouped = groupPoolsByTemplate([makePool(1, 1), makePool(0, 0), makePool(1, 0)])

    expect(grouped.map((g) => g.templateIndex)).toEqual([0, 1])
    expect(grouped[1]?.slots.map((p) => p.slot_index)).toEqual([0, 1])
  })

  it('不修改傳入的陣列', () => {
    const pools = [makePool(0, 1), makePool(0, 0)]
    groupPoolsByTemplate(pools)
    expect(pools.map((p) => p.slot_index)).toEqual([1, 0])
  })
})
