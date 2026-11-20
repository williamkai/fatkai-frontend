import type { CategoryItem, CategoryType } from '../types'

export interface CategoryFilterOption {
  value: number
  label: string
  categoryType: CategoryType
}

export interface CategoryFilterGroup {
  label: string
  categoryType: CategoryType
  options: CategoryFilterOption[]
}

const GROUP_LABELS: Record<CategoryType, string> = {
  expense: '支出分類',
  income: '收入分類',
}

function label(category: CategoryItem, isChild: boolean): string {
  const text = `${category.icon ? category.icon + ' ' : ''}${category.name}`
  return isChild ? `　└ ${text}` : text
}

/** 篩選用分類選項：父分類後面緊接其子分類（只有兩層）；孤兒子分類（父分類不在清單）視為頂層。 */
export function buildCategoryFilterGroups(
  categories: CategoryItem[],
  typeFilter?: string,
): CategoryFilterGroup[] {
  const types: CategoryType[] = ['expense', 'income']
  return types
    .filter((type) => !typeFilter || typeFilter === type)
    .map((type) => {
      const ofType = categories.filter((category) => category.category_type === type)
      const ids = new Set(ofType.map((category) => category.id))
      const options: CategoryFilterOption[] = []
      for (const parent of ofType.filter((c) => c.parent_id == null || !ids.has(c.parent_id))) {
        options.push({ value: parent.id, label: label(parent, false), categoryType: type })
        for (const child of ofType.filter((c) => c.parent_id === parent.id)) {
          options.push({ value: child.id, label: label(child, true), categoryType: type })
        }
      }
      return { label: GROUP_LABELS[type], categoryType: type, options }
    })
    .filter((group) => group.options.length > 0)
}
