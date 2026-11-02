/**
 * Menu Item 表單 ↔ API payload 的純函式：新增送完整欄位；修改只送有變動的欄位（PATCH 語意）。
 */
import type { MenuItem, MenuItemCreate, MenuItemFormValue, MenuItemUpdate } from '../types'

const NUMBER_FIELDS = ['price', 'calories', 'protein', 'fat', 'carbohydrates', 'sodium'] as const

export const emptyMenuItemForm = (): MenuItemFormValue => ({
  name: '',
  description: '',
  price: 1,
  calories: 0,
  protein: 0,
  fat: 0,
  carbohydrates: 0,
  sodium: 0,
  is_active: true,
})

export const menuItemToForm = (item: MenuItem): MenuItemFormValue => ({
  name: item.name,
  description: item.description ?? '',
  price: item.price,
  calories: item.calories,
  protein: item.protein,
  fat: item.fat,
  carbohydrates: item.carbohydrates,
  sodium: item.sodium,
  is_active: item.is_active,
})

const normalizeDescription = (value: string): string | null => {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export const toMenuItemCreate = (form: MenuItemFormValue): MenuItemCreate => {
  const description = normalizeDescription(form.description)
  return {
    name: form.name.trim(),
    ...(description === null ? {} : { description }),
    price: form.price,
    calories: form.calories,
    protein: form.protein,
    fat: form.fat,
    carbohydrates: form.carbohydrates,
    sodium: form.sodium,
    is_active: form.is_active,
  }
}

/** 只放有變動的欄位；說明清空時送 null（契約：null 表示清空） */
export const toMenuItemUpdate = (original: MenuItem, form: MenuItemFormValue): MenuItemUpdate => {
  const patch: MenuItemUpdate = {}
  const name = form.name.trim()
  if (name !== original.name) patch.name = name
  const description = normalizeDescription(form.description)
  if (description !== (original.description ?? null)) patch.description = description
  for (const field of NUMBER_FIELDS) {
    if (form[field] !== original[field]) patch[field] = form[field]
  }
  if (form.is_active !== original.is_active) patch.is_active = form.is_active
  return patch
}
