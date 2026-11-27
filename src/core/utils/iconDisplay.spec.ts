import { describe, expect, it } from 'vitest'
import { isIconImageUrlString } from './iconDisplay'

describe('isIconImageUrlString', () => {
  it.each([
    'https://example.com/icon',
    'http://example.com/icon',
    'data:image/png;base64,abc',
    '/images/icon.svg',
    'relative/icon.WEBP',
    'relative/photo.avif',
  ])('辨識圖片字串：%s', (value) => {
    expect(isIconImageUrlString(value)).toBe(true)
  })

  it.each([undefined, '', '  ', '💪', 'plain-text', 'data:text/plain,hello'])(
    '非圖片值回傳 false：%s',
    (value) => {
      expect(isIconImageUrlString(value)).toBe(false)
    },
  )
})
