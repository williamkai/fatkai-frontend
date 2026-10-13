import { describe, expect, it } from 'vitest'
import { parseResourceRouteId } from './routeId'

describe('資源路由 id', () => {
  it('只接受 int32 正整數', () => {
    expect(parseResourceRouteId('42')).toBe(42)
    expect(parseResourceRouteId('2147483647')).toBe(2147483647)
    for (const value of ['NaN', '1e3', '1.5', '0', '-1', '2147483648', undefined, ['1']]) {
      expect(parseResourceRouteId(value)).toBeNull()
    }
  })
})
