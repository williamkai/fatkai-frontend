import { describe, expect, it } from 'vitest'
import { parseNoteRouteId } from './noteRouteParam'

describe('parseNoteRouteId', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    [['9'], 9],
  ])('接受合法正整數路由參數：%j', (routeParam, expected) => {
    expect(parseNoteRouteId(routeParam)).toBe(expected)
  })

  it.each([
    undefined,
    null,
    '',
    '0',
    '-1',
    '1.5',
    '1e3',
    '12abc',
    ['invalid'],
    Number.MAX_SAFE_INTEGER + 1,
    String(Number.MAX_SAFE_INTEGER + 1),
  ])('拒絕無效或不安全的路由參數：%j', (routeParam) => {
    expect(parseNoteRouteId(routeParam)).toBeNull()
  })
})
