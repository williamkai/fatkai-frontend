import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { DIET_LOG_BATCH_MAX_ITEMS } from '@/features/diet-log/constants'
import type { FoodItem } from '@/features/food-library/types'
import { useDietBasket } from './useDietBasket'

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
    warning: mocks.warning,
  },
}))

function createFood(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: 1,
    client_uuid: 'food-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    display_title: '雞胸肉',
    name: '雞胸肉',
    brand: null,
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    description: null,
    image_url: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 1,
    calories: 123.45,
    protein: 20,
    fat: 2,
    carbohydrates: 3,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: null,
    is_public: true,
    creator_id: null,
    parent_id: null,
    ...overrides,
  }
}

describe('useDietBasket', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-25T04:05:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('L-087：每個 basket 項目加入時固定一個 client_uuid，同食物再加份數不換 UUID', () => {
    const state = useDietBasket()

    state.addToBasket(createFood({ id: 1 }), '2026-07-25')
    state.addToBasket(createFood({ id: 2 }), '2026-07-25')
    const [first, second] = state.basket.value.map((item) => item.client_uuid)
    state.addToBasket(createFood({ id: 1 }), '2026-07-25')

    expect(first).toEqual(expect.any(String))
    expect(second).toEqual(expect.any(String))
    expect(first).not.toBe(second)
    expect(state.basket.value[0]?.client_uuid).toBe(first)
  })

  it('首次加入建立 BasketItem、保留日期瞬時並計算預覽熱量', () => {
    const state = useDietBasket()

    state.addToBasket(createFood({ image_url: '/media/food/chicken.png' }), '2026-07-25')

    expect(state.basket.value).toHaveLength(1)
    expect(state.basket.value[0]).toMatchObject({
      food_item_id: 1,
      name: '雞胸肉',
      serving_count: 1,
      calories: 123.45,
      protein: 20,
      fat: 2,
      carbohydrates: 3,
      unit: 'g',
      image_url: '/media/food/chicken.png',
    })
    expect(new Date(state.basket.value[0]!.record_at!).toISOString()).toBe(
      '2026-07-25T04:05:00.000Z',
    )
    expect(state.basketTotalCalories.value).toBe(123.5)
  })

  it('basketTotals 依份數合計熱量與三大營養素', () => {
    const state = useDietBasket()
    state.addToBasket(createFood(), '2026-07-25')
    state.addToBasket(
      createFood({ id: 2, calories: 100, protein: 5, fat: 1, carbohydrates: 10 }),
      '2026-07-25',
    )
    state.updateBasketServing(0, 2)

    expect(state.basketTotals.value).toEqual({
      calories: 346.9,
      protein: 45,
      fat: 5,
      carbohydrates: 16,
    })
  })

  it('重複食物只增加份數並使用 grouping success', () => {
    const state = useDietBasket()
    const food = createFood()

    state.addToBasket(food, '2026-07-25')
    state.addToBasket(food, '2026-07-25')

    expect(state.basket.value).toHaveLength(1)
    expect(state.basket.value[0]?.serving_count).toBe(2)
    expect(state.basketTotalCalories.value).toBe(246.9)
    expect(mocks.success).toHaveBeenCalledWith({
      message: '份數 +1',
      grouping: true,
      duration: 1000,
    })
  })

  it('達到批次上限後拒絕新種類，但既有種類仍可增加份數', () => {
    const state = useDietBasket()
    state.basket.value = Array.from({ length: DIET_LOG_BATCH_MAX_ITEMS }, (_, index) => ({
      food_item_id: index + 1,
      name: `食物 ${index + 1}`,
      brand: null,
      calories: 10,
      protein: 1,
      fat: 1,
      carbohydrates: 1,
      unit: 'g',
      serving_count: 1,
      record_at: '2026-07-25T04:05:00Z',
    }))

    state.addToBasket(createFood({ id: 999 }), '2026-07-25')
    state.addToBasket(createFood({ id: 1 }), '2026-07-25')

    expect(state.isBasketFull.value).toBe(true)
    expect(state.basket.value).toHaveLength(DIET_LOG_BATCH_MAX_ITEMS)
    expect(state.basket.value[0]?.serving_count).toBe(2)
    expect(mocks.warning).toHaveBeenCalledWith(`單次最多加入 ${DIET_LOG_BATCH_MAX_ITEMS} 種食物`)
  })

  it('可移除指定項目並清空整個購物籃', () => {
    const state = useDietBasket()
    state.addToBasket(createFood({ id: 1 }), '2026-07-25')
    state.addToBasket(createFood({ id: 2, name: '地瓜' }), '2026-07-25')

    state.removeFromBasket(0)
    expect(state.basket.value.map((item) => item.food_item_id)).toEqual([2])

    state.clearBasket()
    expect(state.basket.value).toEqual([])
    expect(state.basketTotalCalories.value).toBe(0)
  })

  it('updateBasketServing 更新指定項目份數，索引無效或非有限數字則忽略', () => {
    const state = useDietBasket()
    state.addToBasket(createFood({ id: 1 }), '2026-07-25')

    state.updateBasketServing(0, 3)
    expect(state.basket.value[0]?.serving_count).toBe(3)

    state.updateBasketServing(0, Number.NaN)
    expect(state.basket.value[0]?.serving_count).toBe(3)

    state.updateBasketServing(5, 2)
    expect(state.basket.value[0]?.serving_count).toBe(3)
  })
})
