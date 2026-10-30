import { describe, expect, it } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import routes from './routes'

describe('food-recommendation routes', () => {
  it('新增黑名單頁同時要求 FOOD_RECOMMENDATION 與 FOOD_LIB（搜尋走 /food-items）', () => {
    const route = routes.find((r) => r.name === 'FoodRecommendationBlocklistAdd')

    expect(route?.meta?.requiredModulesAll).toEqual([
      SystemModuleCode.FOOD_RECOMMENDATION,
      SystemModuleCode.FOOD_LIB,
    ])
  })
})
