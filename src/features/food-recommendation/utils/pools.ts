import type { RecommendationPool, TemplatePools } from '../types'

/** 後端 pools 是平的清單，依 template_index 分組、再依 slot_index 排序，供畫面逐 Slot 呈現 */
export function groupPoolsByTemplate(pools: readonly RecommendationPool[]): TemplatePools[] {
  const byTemplate = new Map<number, RecommendationPool[]>()
  for (const pool of pools) {
    const slots = byTemplate.get(pool.template_index) ?? []
    slots.push(pool)
    byTemplate.set(pool.template_index, slots)
  }
  return [...byTemplate.entries()]
    .sort(([a], [b]) => a - b)
    .map(([templateIndex, slots]) => ({
      templateIndex,
      slots: [...slots].sort((a, b) => a.slot_index - b.slot_index),
    }))
}
