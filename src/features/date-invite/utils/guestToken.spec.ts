import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildGuestLink, consumeGuestToken } from './guestToken'

describe('buildGuestLink', () => {
  it('token 放在 #tk= fragment，不進 path／query', () => {
    expect(buildGuestLink('https://app.example', 'abc-123')).toBe(
      'https://app.example/date-invites/guest#tk=abc-123',
    )
  })

  it('token 中的特殊字元會被編碼', () => {
    expect(buildGuestLink('https://app.example', 'a b&c')).toBe(
      'https://app.example/date-invites/guest#tk=a%20b%26c',
    )
  })
})

describe('consumeGuestToken', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/date-invites/guest')
  })

  afterEach(() => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  it('讀取 #tk= 後以 replaceState 清掉 fragment，並保留 path／query', () => {
    window.history.replaceState(null, '', '/date-invites/guest?x=1#tk=abc-123')
    expect(consumeGuestToken()).toBe('abc-123')
    expect(window.location.hash).toBe('')
    expect(window.location.pathname + window.location.search).toBe('/date-invites/guest?x=1')
  })

  it('fragment 被清掉後（例如重新整理）仍可從 sessionStorage 取回同一 token', () => {
    window.history.replaceState(null, '', '/date-invites/guest#tk=abc-123')
    consumeGuestToken()
    expect(consumeGuestToken()).toBe('abc-123')
  })

  it('新的 #tk= 會覆蓋先前保存的 token', () => {
    window.history.replaceState(null, '', '/date-invites/guest#tk=old')
    consumeGuestToken()
    window.history.replaceState(null, '', '/date-invites/guest#tk=new')
    expect(consumeGuestToken()).toBe('new')
  })

  it('沒有 fragment 也沒有保存的 token 時回傳 null', () => {
    expect(consumeGuestToken()).toBeNull()
  })

  it('tk 為空字串時視為沒有 token', () => {
    window.history.replaceState(null, '', '/date-invites/guest#tk=')
    expect(consumeGuestToken()).toBeNull()
  })
})
