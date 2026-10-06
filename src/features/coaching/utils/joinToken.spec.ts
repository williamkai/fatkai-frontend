import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildJoinLink, clearJoinToken, consumeJoinToken, hasPendingJoinToken } from './joinToken'

describe('joinToken', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/coaching/join')
  })

  afterEach(() => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  it('讀取 #tk= 後以 replaceState 清掉 fragment，並保留 path／query', () => {
    window.history.replaceState(null, '', '/coaching/join?x=1#tk=abc-123')
    expect(consumeJoinToken()).toBe('abc-123')
    expect(window.location.hash).toBe('')
    expect(window.location.pathname + window.location.search).toBe('/coaching/join?x=1')
  })

  it('fragment 被清掉後（登入往返或重新整理）仍可從 sessionStorage 取回同一 token', () => {
    window.history.replaceState(null, '', '/coaching/join#tk=abc-123')
    consumeJoinToken()
    expect(consumeJoinToken()).toBe('abc-123')
    expect(hasPendingJoinToken()).toBe(true)
  })

  it('沒有 fragment 也沒有暫存時回傳 null', () => {
    expect(consumeJoinToken()).toBeNull()
    expect(hasPendingJoinToken()).toBe(false)
  })

  it('clearJoinToken 後不再有等待處理的 token', () => {
    window.history.replaceState(null, '', '/coaching/join#tk=abc-123')
    consumeJoinToken()
    clearJoinToken()
    expect(hasPendingJoinToken()).toBe(false)
    expect(consumeJoinToken()).toBeNull()
  })
})

describe('buildJoinLink', () => {
  it('token 放在 #tk= fragment，不進 path／query，特殊字元會被編碼', () => {
    expect(buildJoinLink('https://app.example', 'abc-123')).toBe(
      'https://app.example/coaching/join#tk=abc-123',
    )
    expect(buildJoinLink('https://app.example', 'a b&c')).toBe(
      'https://app.example/coaching/join#tk=a%20b%26c',
    )
  })
})
