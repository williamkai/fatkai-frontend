import { describe, expect, it } from 'vitest'
import { CHAT_ROOM_PASSWORD_MAX_BYTES } from '../constants'
import { exceedsPasswordByteLimit, getUtf8ByteLength } from './passwordBytes'

describe('getUtf8ByteLength', () => {
  it('ASCII 一字 1 byte、中文一字 3 bytes、emoji 4 bytes', () => {
    expect(getUtf8ByteLength('abc')).toBe(3)
    expect(getUtf8ByteLength('密碼')).toBe(6)
    expect(getUtf8ByteLength('😀')).toBe(4)
    expect(getUtf8ByteLength('')).toBe(0)
  })
})

describe('exceedsPasswordByteLimit', () => {
  it('剛好 72 bytes 可通過，超過 1 byte 即不可', () => {
    expect(CHAT_ROOM_PASSWORD_MAX_BYTES).toBe(72)
    expect(exceedsPasswordByteLimit('a'.repeat(72))).toBe(false)
    expect(exceedsPasswordByteLimit('a'.repeat(73))).toBe(true)
  })

  it('中文 24 字剛好 72 bytes，25 字超過（字元數遠小於舊的 100 上限也會被擋）', () => {
    expect(exceedsPasswordByteLimit('密'.repeat(24))).toBe(false)
    expect(exceedsPasswordByteLimit('密'.repeat(25))).toBe(true)
  })
})
