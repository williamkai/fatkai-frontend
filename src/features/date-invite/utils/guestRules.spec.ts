import { describe, expect, it } from 'vitest'
import { canRemoveGuest } from './guestRules'

describe('canRemoveGuest', () => {
  it('open 時任何狀態的受邀者都可移除', () => {
    for (const status of ['pending', 'responded', 'confirmed', 'withdrawn'] as const) {
      expect(canRemoveGuest('open', status)).toBe(true)
    }
  })

  it('finalized 時 responded／confirmed 不可移除，pending／withdrawn 可移除', () => {
    expect(canRemoveGuest('finalized', 'responded')).toBe(false)
    expect(canRemoveGuest('finalized', 'confirmed')).toBe(false)
    expect(canRemoveGuest('finalized', 'pending')).toBe(true)
    expect(canRemoveGuest('finalized', 'withdrawn')).toBe(true)
  })
})
