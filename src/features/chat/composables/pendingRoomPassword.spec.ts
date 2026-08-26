import { describe, expect, it } from 'vitest'
import { consumePendingRoomPassword, setPendingRoomPassword } from './pendingRoomPassword'

describe('pendingRoomPassword', () => {
  it('set 後對同一個 roomId consume 一次，會回傳密碼並清空', () => {
    setPendingRoomPassword(1, 'secret')

    expect(consumePendingRoomPassword(1)).toBe('secret')
    // 清空後再 consume 同一個 roomId，應回傳 undefined
    expect(consumePendingRoomPassword(1)).toBeUndefined()
  })

  it('consume 不同的 roomId 時回傳 undefined，且不清空原本暫存的密碼', () => {
    setPendingRoomPassword(1, 'secret')

    expect(consumePendingRoomPassword(2)).toBeUndefined()
    // 暫存的密碼仍屬於 roomId 1，尚未被清空
    expect(consumePendingRoomPassword(1)).toBe('secret')
  })

  it('尚未 set 過任何密碼時 consume 回傳 undefined', () => {
    expect(consumePendingRoomPassword(999)).toBeUndefined()
  })

  it('set 兩次不同房間後，只有最後一次 set 的房間能 consume 到密碼', () => {
    setPendingRoomPassword(1, 'first')
    setPendingRoomPassword(2, 'second')

    expect(consumePendingRoomPassword(1)).toBeUndefined()
    expect(consumePendingRoomPassword(2)).toBe('second')
  })
})
