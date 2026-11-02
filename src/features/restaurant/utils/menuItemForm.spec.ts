import { describe, expect, it } from 'vitest'

import type { MenuItem } from '../types'
import { menuItemToForm, toMenuItemCreate, toMenuItemUpdate } from './menuItemForm'

const item: MenuItem = {
  id: 7,
  name: '雞腿便當',
  description: '附三樣配菜',
  image_url: null,
  price: 120,
  calories: 750.5,
  protein: 35.25,
  fat: 20,
  carbohydrates: 90.1,
  sodium: 1200,
  is_active: true,
  created_at: '2026-11-01T02:00:00Z',
  updated_at: '2026-11-02T02:00:00Z',
}

describe('toMenuItemCreate', () => {
  it('去掉名稱前後空白，空白說明不送出', () => {
    const payload = toMenuItemCreate({ ...menuItemToForm(item), name: '  排骨便當 ', description: '  ' })
    expect(payload.name).toBe('排骨便當')
    expect(payload).not.toHaveProperty('description')
    expect(payload.price).toBe(120)
  })
})

describe('toMenuItemUpdate', () => {
  it('只改價格時 PATCH 只帶 price（F9）', () => {
    expect(toMenuItemUpdate(item, { ...menuItemToForm(item), price: 130 })).toEqual({ price: 130 })
  })

  it('清空說明時送 description: null（F9）', () => {
    expect(toMenuItemUpdate(item, { ...menuItemToForm(item), description: '' })).toEqual({
      description: null,
    })
  })

  it('名稱只差前後空白視為未變動', () => {
    expect(toMenuItemUpdate(item, { ...menuItemToForm(item), name: ' 雞腿便當 ' })).toEqual({})
  })

  it('原本沒有說明、表單也空白時不送 description', () => {
    const noDesc: MenuItem = { ...item, description: null }
    expect(toMenuItemUpdate(noDesc, menuItemToForm(noDesc))).toEqual({})
  })
})
