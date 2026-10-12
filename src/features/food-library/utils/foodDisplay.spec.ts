import { describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_FOOD_ICON,
  describeAllergens,
  fallbackToDefaultFoodIcon,
  foodDisplayIcon,
  foodSourceText,
} from './foodDisplay'

describe('describeAllergens', () => {
  const labels = { milk: '牛奶', egg: '蛋' }

  it('null 是「未知」，不能當成沒有過敏原', () => {
    expect(describeAllergens(null, labels)).toEqual({ kind: 'unknown' })
  })

  it('[] 才是「來源標示沒有」，與 null 不同', () => {
    expect(describeAllergens([], labels)).toEqual({ kind: 'none' })
  })

  it('有值時轉成中文標籤，對不到的代碼退回代碼本身', () => {
    expect(describeAllergens(['milk', 'kiwi'], labels)).toEqual({
      kind: 'list',
      labels: ['牛奶', 'kiwi'],
    })
  })
})

describe('foodSourceText', () => {
  it('以後端的 source_label 為準，不自己重組', () => {
    expect(
      foodSourceText({
        source_label: '全家｜洪師父',
        vendors: [{ id: 1, name: '別的名字' }],
        brand: '別的品牌',
      }),
    ).toBe('全家｜洪師父')
  })

  it('本機草稿沒有 source_label 時退回廠商名稱與品牌', () => {
    expect(
      foodSourceText({
        source_label: null,
        vendors: [
          { id: 1, name: '全家' },
          { id: 2, name: '7-11' },
        ],
        brand: '統一',
      }),
    ).toBe('全家、7-11｜統一')
    expect(foodSourceText({ source_label: null, vendors: [], brand: null })).toBe('')
  })
})

describe('缺欄位容錯（前端先於後端上線、舊快取）', () => {
  it('allergens 缺值視為未知，絕不顯示成沒有', () => {
    expect(describeAllergens(undefined as unknown as null, {})).toEqual({ kind: 'unknown' })
  })

  it('vendors 缺值時 foodSourceText 不丟例外', () => {
    expect(foodSourceText({ source_label: null, vendors: undefined as never, brand: '統一' })).toBe(
      '統一',
    )
  })
})

describe('foodDisplayIcon／fallbackToDefaultFoodIcon（N41）', () => {
  it('沒有圖片網址時退回預設食物圖示', () => {
    expect(foodDisplayIcon(null)).toBe(DEFAULT_FOOD_ICON)
    expect(foodDisplayIcon(undefined)).toBe(DEFAULT_FOOD_ICON)
  })

  it('外部圖片載入失敗時把 src 換成預設圖示，預設圖也失敗時不再改動', () => {
    const img = document.createElement('img')
    img.setAttribute('src', 'https://example.com/broken.png')

    fallbackToDefaultFoodIcon({ target: img } as unknown as Event)
    expect(img.getAttribute('src')).toBe(DEFAULT_FOOD_ICON)

    const setter = vi.spyOn(img, 'src', 'set')
    fallbackToDefaultFoodIcon({ target: img } as unknown as Event)
    expect(setter).not.toHaveBeenCalled()
  })
})
