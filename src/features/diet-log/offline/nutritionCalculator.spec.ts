import { describe, expect, it } from 'vitest'
import { calculateOfflineDietNutrients } from './nutritionCalculator'

describe('calculateOfflineDietNutrients', () => {
  it('十進位半數依 HALF_UP 捨入，與後端快照一致', () => {
    const nutrients = calculateOfflineDietNutrients(
      {
        calories: 0,
        protein: 2.01,
        fat: 0,
        carbohydrates: 0,
        sodium: null,
      },
      0.5,
    )

    expect(nutrients.loggedProtein).toBe(1.01)
  })
})
