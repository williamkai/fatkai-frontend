import { describe, expect, it } from 'vitest'
import { splitFoodNameDisplay } from './foodNameDisplay'

describe('splitFoodNameDisplay', () => {
  it('拆出名稱結尾的全形括號後綴', () => {
    expect(splitFoodNameDisplay('雞胸肉（去皮）')).toEqual({
      main: '雞胸肉',
      suffix: '（去皮）',
    })
  })

  it('拆出名稱結尾的半形括號後綴', () => {
    expect(splitFoodNameDisplay('Greek yogurt (plain)')).toEqual({
      main: 'Greek yogurt ',
      suffix: '(plain)',
    })
  })

  it('名稱沒有結尾括號時維持原樣', () => {
    expect(splitFoodNameDisplay('香蕉（熟）切片')).toEqual({
      main: '香蕉（熟）切片',
      suffix: '',
    })
  })

  it('後綴太長時不拆，交給整段換行顯示', () => {
    const name = '便當(字長度問題字長度問題字長度問題字長度問題)'
    expect(splitFoodNameDisplay(name)).toEqual({ main: name, suffix: '' })
  })
})
