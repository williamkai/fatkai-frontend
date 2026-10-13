import { describe, expect, it } from 'vitest'
import { calculateOfflineDietNutrients, scaleOfflineDietNutrients } from './nutritionCalculator'

describe('calculateOfflineDietNutrients', () => {
  it('S31：小數乘法半位不因浮點乘積偏低而捨去，份數先捨入至兩位', () => {
    const food = { calories: 1, protein: 1.15, fat: 0, carbohydrates: 0, sodium: null }
    expect(calculateOfflineDietNutrients(food, 1.5).loggedProtein).toBe(1.73)
    expect(calculateOfflineDietNutrients(food, 1.504).loggedProtein).toBe(1.73)
    expect(calculateOfflineDietNutrients(food, 1.506).loggedProtein).toBe(1.74)
  })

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

describe('scaleOfflineDietNutrients', () => {
  const logged = {
    loggedCalories: 165,
    loggedProtein: 31,
    loggedFat: 3.6,
    loggedCarbs: 0,
    loggedSodium: 74,
  }

  it('依新舊份數比例縮放既有快照（食物已刪除、找不到食物列時使用），各欄位精度與 HALF_UP 同離線試算', () => {
    expect(scaleOfflineDietNutrients(logged, 1, 2)).toEqual({
      loggedCalories: 330,
      loggedProtein: 62,
      loggedFat: 7.2,
      loggedCarbs: 0,
      loggedSodium: 148,
    })
  })

  it('份數縮小同樣按比例並四捨五入', () => {
    expect(scaleOfflineDietNutrients(logged, 2, 1)).toEqual({
      loggedCalories: 82.5,
      loggedProtein: 15.5,
      loggedFat: 1.8,
      loggedCarbs: 0,
      loggedSodium: 37,
    })
  })

  it('S31：沒有 Food Item 的快照比例縮放也只在最後四捨五入', () => {
    expect(scaleOfflineDietNutrients({ ...logged, loggedProtein: 1.15 }, 2, 3)?.loggedProtein).toBe(
      1.73,
    )
  })

  it('舊份數為 0 時無法推算比例，回傳 null 由呼叫端決定是否保留原值', () => {
    expect(scaleOfflineDietNutrients(logged, 0, 2)).toBeNull()
  })
})
