import type { ResolvedTemplatePreset, TemplatePresetDefinition } from '../types'

interface CategoryRef {
  id: number
  code: string
  /** 未提供視為啟用 */
  is_active?: boolean
}

/**
 * 把以 Category `code` 定義的預設選項解析成含 `id` 的 Bundle Template。
 * 找不到（或已停用）的 code 略過；某個 Slot 群組全缺時，整個預設選項隱藏。
 */
export function resolveTemplatePresets(
  definitions: ReadonlyArray<TemplatePresetDefinition>,
  categories: ReadonlyArray<CategoryRef>,
): ResolvedTemplatePreset[] {
  const idByCode = new Map<string, number>()
  for (const category of categories) {
    if (category.is_active !== false) idByCode.set(category.code, category.id)
  }

  const resolved: ResolvedTemplatePreset[] = []
  for (const definition of definitions) {
    const slots: Array<{ category_ids?: number[] }> = []
    let hasMissingGroup = false
    for (const codes of definition.slots) {
      if (codes.length === 0) {
        slots.push({})
        continue
      }
      const ids = codes.flatMap((code) => idByCode.get(code) ?? [])
      if (ids.length === 0) {
        hasMissingGroup = true
        break
      }
      slots.push({ category_ids: ids })
    }
    if (!hasMissingGroup) {
      resolved.push({ key: definition.key, label: definition.label, template: { slots } })
    }
  }
  return resolved
}
