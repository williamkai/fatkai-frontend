/**
 * Menu Item 表單上限與精度：對齊 fatkai-api#16 第 6 節契約（上限屬契約，調整走契約變更）。
 * 與食物庫的 NUTRITION_INPUT 上限不同，所以留在本 feature。
 */
export const MENU_ITEM_INPUT = {
  nameMaxLength: 50,
  descriptionMaxLength: 500,
  price: { min: 1, max: 9999, precision: 0, step: 1 },
  calories: { min: 0, max: 9999.9, precision: 1, step: 0.1 },
  macros: { min: 0, max: 999.99, precision: 2, step: 0.01 },
  sodium: { min: 0, max: 99999, precision: 0, step: 1 },
} as const

export const MENU_ITEM_PAGE_SIZE = 20
