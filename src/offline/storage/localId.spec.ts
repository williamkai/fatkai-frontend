import { describe, expect, it } from 'vitest'
import { localIdFromClientUuid } from '@/offline/storage/localId'

describe('localIdFromClientUuid', () => {
  it('對同一個 clientUuid 永遠回傳同一個數字', () => {
    const a = localIdFromClientUuid('c-1')
    const b = localIdFromClientUuid('c-1')
    expect(a).toBe(b)
  })

  it('不同 clientUuid 通常對到不同數字', () => {
    expect(localIdFromClientUuid('c-1')).not.toBe(localIdFromClientUuid('c-2'))
  })

  it('永遠回傳負整數，跟真正的伺服器 id（正整數）明確區分', () => {
    expect(localIdFromClientUuid('c-1')).toBeLessThan(0)
    expect(Number.isInteger(localIdFromClientUuid('c-1'))).toBe(true)
  })

  it('空字串也能穩定得到同一個結果', () => {
    expect(localIdFromClientUuid('')).toBe(localIdFromClientUuid(''))
  })
})
