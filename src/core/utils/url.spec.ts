import { describe, expect, it } from 'vitest'
import { API_BASE_URL, resolveApiUrl } from './url'

describe('resolveApiUrl', () => {
  it('空值回傳空字串', () => {
    expect(resolveApiUrl(null)).toBe('')
    expect(resolveApiUrl(undefined)).toBe('')
    expect(resolveApiUrl('')).toBe('')
  })

  it.each([
    'https://cdn.example.com/image.png',
    'http://cdn.example.com/image.png',
    'data:image/png;base64,abc',
    'blob:https://example.com/blob-id',
  ])('完整或內嵌 URL 保持原樣：%s', (url) => {
    expect(resolveApiUrl(url)).toBe(url)
  })

  it('相對路徑補 API base，並避免重複斜線', () => {
    const base = API_BASE_URL.replace(/\/$/, '')

    expect(resolveApiUrl('/media/image.png')).toBe(`${base}/media/image.png`)
    expect(resolveApiUrl('media/image.png')).toBe(`${base}/media/image.png`)
  })
})
