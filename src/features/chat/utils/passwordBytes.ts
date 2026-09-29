import { CHAT_ROOM_PASSWORD_MAX_BYTES } from '../constants'

const encoder = new TextEncoder()

export function getUtf8ByteLength(value: string): number {
  return encoder.encode(value).length
}

export function exceedsPasswordByteLimit(value: string): boolean {
  return getUtf8ByteLength(value) > CHAT_ROOM_PASSWORD_MAX_BYTES
}
