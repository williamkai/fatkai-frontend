import { describe, expect, it } from 'vitest'
import { getPublicDisplayTags } from './noteTags'

describe('getPublicDisplayTags', () => {
  it('隱藏 guide: 開頭的內部標籤並保留其餘順序', () => {
    expect(getPublicDisplayTags(['飲食', 'guide:DIET_LOG', '減脂'])).toEqual(['飲食', '減脂'])
  })

  it('前後有空白的 guide: 標籤也會隱藏，名稱含 guide 但不是前綴者保留', () => {
    expect(getPublicDisplayTags([' guide:OVERVIEW', 'my-guide:x', 'guide'])).toEqual([
      'my-guide:x',
      'guide',
    ])
  })

  it('null 或 undefined 視為沒有標籤', () => {
    expect(getPublicDisplayTags(null)).toEqual([])
    expect(getPublicDisplayTags(undefined)).toEqual([])
  })
})
